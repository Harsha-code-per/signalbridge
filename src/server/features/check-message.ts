import { createHash } from 'node:crypto';
import type { CheckRequest, CheckResult } from '../../shared/contracts.js';
import type { Place } from '../../shared/districts.js';
import type { Extractor } from '../adapters/extraction.js';
import type { SourceSnapshot } from '../adapters/source.js';
import { defaultLimits, type Limits } from '../config.js';
import { verifyClaim } from './verification.js';

const requestWindow = 60_000;

interface CheckDependencies {
  extractor: Extractor;
  source: (district: string) => Promise<SourceSnapshot>;
  clock: () => number;
  limits?: Limits;
}

async function checkMessage(
  input: CheckRequest,
  place: Place,
  now: number,
  { extractor, source }: CheckDependencies,
): Promise<CheckResult> {
  const [claims, snapshot] = await Promise.all([
    extractor.extract(input, now),
    source(place.district),
  ]);
  return {
    mode: 'live',
    checkedAt: new Date(now).toISOString(),
    ...place,
    model: extractor.model,
    sourceStatus: snapshot.state,
    claims: claims.map((claim) => verifyClaim(claim, { place, now, source: snapshot })),
  };
}

/**
 * Share overlapping identical checks without retaining completed responses or message text.
 * New work is limited per client first, so one caller cannot spend the shared free-tier budget.
 */
export function createCheckService(dependencies: CheckDependencies) {
  const { clock, limits = defaultLimits } = dependencies;
  let windowStarted = clock();
  let requests = 0;
  const perClient = new Map<string, number>();
  const pending = new Map<string, Promise<CheckResult>>();

  return (input: CheckRequest, place: Place, client = 'unknown'): Promise<CheckResult> | null => {
    const key = createHash('sha256')
      .update(JSON.stringify([place.district, input.message]))
      .digest('hex');
    const existing = pending.get(key);
    if (existing) return existing;

    const now = clock();
    if (now - windowStarted >= requestWindow) {
      windowStarted = now;
      requests = 0;
      perClient.clear();
    }
    const used = perClient.get(client) ?? 0;
    if (
      used >= limits.checksPerClient ||
      requests >= limits.checksPerMinute ||
      pending.size >= limits.parallelChecks
    ) {
      return null;
    }

    requests += 1;
    perClient.set(client, used + 1);
    const work = checkMessage(input, place, now, dependencies).finally(() => pending.delete(key));
    pending.set(key, work);
    return work;
  };
}
