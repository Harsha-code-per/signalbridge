import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/server/app.js';
import type { Extractor } from '../../src/server/adapters/extraction.js';
import type { SourceSnapshot } from '../../src/server/adapters/source.js';
import { advisory, notice, now } from '../fixtures.js';

const inputs = { message: `Forwarded: ${advisory.quote}`, district: 'Baramulla' };

function setup(clock = () => now) {
  const extract = vi.fn<Extractor['extract']>(async () => [advisory]);
  const source = vi.fn<() => Promise<SourceSnapshot>>(async () => ({
    state: 'reachable',
    notices: [notice],
  }));
  const app = createApp({ extractor: { model: 'gemini-test', extract }, source, clock });
  return { app, extract, source };
}

function post(
  app: ReturnType<typeof createApp>,
  data: string = JSON.stringify(inputs),
  headers = {},
) {
  return app.request('/api/check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: data,
  });
}

describe('SignalBridge API', () => {
  it('validates input and returns provenance from both injected live services', async () => {
    const { app, extract, source } = setup();
    const res = await post(app, JSON.stringify(inputs), { Origin: 'http://localhost' });
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(await res.json()).toMatchObject({
      mode: 'live',
      model: 'gemini-test',
      claims: [{ status: 'supported', evidence: notice }],
    });
    expect(extract).toHaveBeenCalledWith(inputs, now);
    expect(source).toHaveBeenCalledExactlyOnceWith('Baramulla');
  });

  it('provides a labeled replay without using a model credential', async () => {
    const { app, extract } = setup();
    const res = await app.request('/api/example');
    expect(await res.json()).toMatchObject({
      mode: 'replay',
      sourceStatus: 'archive',
      model: null,
      claims: [{ status: 'supported' }, { status: 'unconfirmed', reason: 'outside-scope' }],
    });
    expect(extract).not.toHaveBeenCalled();
    expect((await app.request('/api/unknown')).status).toBe(404);
  });

  it.each([
    ['{"invalid"', {}, 400],
    [JSON.stringify({ ...inputs, district: 'Unknown' }), {}, 400],
    [JSON.stringify({ ...inputs, url: 'https://unexpected.invalid' }), {}, 400],
    [JSON.stringify(inputs), { Origin: 'https://unexpected.invalid' }, 403],
    [JSON.stringify(inputs), { Origin: 'invalid' }, 403],
    [JSON.stringify(inputs), { 'sec-fetch-site': 'cross-site' }, 403],
    [JSON.stringify(inputs), { 'Content-Type': 'text/plain' }, 415],
    ['X'.repeat(12_001), { 'Content-Length': '12001' }, 413],
  ])('rejects invalid HTTP requests before calling the model', async (body, headers, status) => {
    const { app, extract } = setup();
    expect((await post(app, body, headers)).status).toBe(status);
    expect(extract).not.toHaveBeenCalled();
  });

  it('keeps the replay available if free-tier inference is unconfigured', async () => {
    const app = createApp({
      extractor: null,
      source: async () => ({ state: 'unavailable', notices: [] }),
    });
    expect(await (await app.request('/api/health')).json()).toEqual({
      status: 'ok',
      geminiConfigured: false,
    });
    expect((await post(app)).status).toBe(503);
    expect((await app.request('/api/example')).ok).toBe(true);
  });

  it('does not return provider error details or produce a fictional result', async () => {
    const { app, extract } = setup();
    extract.mockRejectedValueOnce(new Error('internal secret'));
    const res = await post(app);
    expect(res.status).toBe(502);
    expect(await res.text()).not.toContain('internal secret');
    expect((await post(app)).status).toBe(200);
  });

  it('labels a provider quota error so users can open the replay', async () => {
    const { app, extract } = setup();
    extract.mockRejectedValueOnce(Object.assign(new Error('temporary quota'), { status: 429 }));
    const response = await post(app);
    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('60');
    expect(await response.json()).toEqual({
      error: 'Gemini reached its free-tier quota. Try later or open the archived example.',
    });
  });

  it('stops submissions at the shared budget and reopens in the next window', async () => {
    let clock = now;
    const { app, extract } = setup(() => clock);
    const from = (client: string) =>
      post(app, JSON.stringify(inputs), { 'X-Forwarded-For': client });
    for (let i = 0; i < 12; i += 1) expect((await from(`10.0.0.${i % 3}`)).ok).toBe(true);
    const denied = await from('10.0.0.9');
    expect(denied.status).toBe(429);
    expect(denied.headers.get('retry-after')).toBe('30');
    expect(extract).toHaveBeenCalledTimes(12);
    clock += 60_000;
    expect((await from('10.0.0.9')).ok).toBe(true);
  });

  it('limits one client to its own share, identified by the last forwarded hop', async () => {
    const { app } = setup();
    const from = (hops: string) => post(app, JSON.stringify(inputs), { 'X-Forwarded-For': hops });
    for (let i = 0; i < 4; i += 1)
      expect((await from(`198.51.100.${i}, 203.0.113.7`)).ok).toBe(true);
    expect((await from('198.51.100.99, 203.0.113.7')).status).toBe(429);
    expect((await from('203.0.113.8')).ok).toBe(true);
  });

  it('serves the same content security policy as the static host configuration', async () => {
    const hosting = JSON.parse(
      readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'),
    ) as {
      headers: { headers: { key: string; value: string }[] }[];
    };
    const staticPolicy = hosting.headers
      .flatMap((entry) => entry.headers)
      .find((header) => header.key === 'Content-Security-Policy')?.value;
    const { app } = setup();
    const apiPolicy = (await app.request('/api/health')).headers.get('content-security-policy');
    const directives = (policy: string | null | undefined) =>
      (policy ?? '')
        .split(';')
        .map((directive) => directive.trim())
        .filter(Boolean)
        .sort();
    expect(directives(apiPolicy)).toEqual(directives(staticPolicy));
  });
});
