import type { Evidence } from '../shared/contracts.js';
import { HTTP } from './http-status.js';
import { warn } from './lib/logger.js';
import { capLinks, currentNotices, feedUrl, parseCap } from './cap.js';

const refreshInterval = 60_000;
const sourceDeadline = 8_000;
const fetchConcurrency = 6;
const documentLimit = 24;
const maxListingBytes = 512_000;
const maxAlertBytes = 64_000;

export interface SourceSnapshot {
  state: 'reachable' | 'partial' | 'unavailable';
  notices: Evidence[];
}

function linkedDistrict(entry: string, district: string): boolean {
  const normalize = (value: string) => value.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, ' ');
  return ` ${normalize(entry)} `.includes(` ${normalize(district)} `);
}

function candidateLinks(listing: string, district: string): string[] {
  const blocks = listing.split(/<item\b|<div class="Snippet"[^>]*>|<\/dd>/iu);
  const relevant = blocks.filter((block) => linkedDistrict(block, district)).flatMap(capLinks);
  return [...new Set([...relevant, ...capLinks(listing)])].slice(0, documentLimit);
}

class SourceHttpError extends Error {
  constructor(readonly status: number) {
    super('Source response unavailable');
  }
}

async function boundedText(response: Response, maxBytes: number): Promise<string> {
  if (!response.ok) throw new SourceHttpError(response.status);
  if (!response.body) throw new Error('Source response had no body');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let length = 0;
  let result = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return result + decoder.decode();
      length += value.byteLength;
      if (length > maxBytes) throw new Error('Source response exceeded its limit');
      result += decoder.decode(value, { stream: true });
    }
  } finally {
    void reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}

type Fetch = typeof globalThis.fetch;

function getText(fetcher: Fetch, url: string, signal: AbortSignal, limit: number): Promise<string> {
  return fetcher(url, { redirect: 'error', signal }).then((response) =>
    boundedText(response, limit),
  );
}

async function readAlert(fetcher: Fetch, url: string, signal: AbortSignal) {
  let body: string;
  try {
    body = await getText(fetcher, url, signal, maxAlertBytes);
  } catch (error) {
    const transient =
      error instanceof TypeError ||
      (error instanceof SourceHttpError &&
        (error.status >= 500 || error.status === HTTP.tooManyRequests));
    if (!transient || signal.aborted) throw error;
    body = await getText(fetcher, url, signal, maxAlertBytes);
  }
  return parseCap(body, url);
}

async function refresh(fetcher: Fetch, district: string, now: number): Promise<SourceSnapshot> {
  const signal = AbortSignal.timeout(sourceDeadline);
  const listing = await getText(fetcher, feedUrl, signal, maxListingBytes);
  const links = candidateLinks(listing, district);
  if (links.length === 0) throw new Error('No CAP identifiers found in the listing');

  const found: NonNullable<ReturnType<typeof parseCap>>[] = [];
  let failures = 0;
  for (let index = 0; index < links.length; index += fetchConcurrency) {
    const results = await Promise.allSettled(
      links.slice(index, index + fetchConcurrency).map((url) => readAlert(fetcher, url, signal)),
    );
    for (const entry of results) {
      if (entry.status === 'rejected') failures += 1;
      else if (entry.value) found.push(entry.value);
    }
  }

  if (failures > 0) warn('cap_fetch_partial', { count: failures });
  if (found.length === 0) throw new Error('CAP records unavailable');
  return { state: failures ? 'partial' : 'reachable', notices: currentNotices(found, now) };
}

/** Coalesce identical requests. Only public alert data enters this short-lived cache. */
export function createSachetSource(fetcher: Fetch = fetch, clock = Date.now) {
  const cache = new Map<string, { expires: number; work: Promise<SourceSnapshot> }>();
  return (district: string): Promise<SourceSnapshot> => {
    const now = clock();
    const cached = cache.get(district);
    if (cached && cached.expires > now) return cached.work;

    const work = refresh(fetcher, district, now).catch((): SourceSnapshot => {
      cache.delete(district);
      return { state: 'unavailable', notices: [] };
    });
    cache.set(district, { expires: now + refreshInterval, work });
    return work;
  };
}
