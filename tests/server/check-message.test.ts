import { expect, it, vi } from 'vitest';
import { createCheckService } from '../../src/server/features/check-message.js';
import { findPlace } from '../../src/shared/districts.js';
import type { Claim } from '../../src/shared/contracts.js';
import { advisory, notice, now } from '../fixtures.js';

const place = findPlace('Baramulla')!;
const input = { district: place.district, message: advisory.quote };

function pendingClaims() {
  let resolve!: (claims: Claim[]) => void;
  const promise = new Promise<Claim[]>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

it('coalesces identical pending checks and discards the entry when the work finishes', async () => {
  const upstream = pendingClaims();
  const extract = vi.fn(() => upstream.promise);
  const source = vi.fn(async () => ({ state: 'reachable' as const, notices: [notice] }));
  const check = createCheckService({
    extractor: { model: 'gemini-test', extract },
    source,
    clock: () => now,
  });
  const first = check(input, place);
  expect(check(input, place)).toBe(first);
  expect(extract).toHaveBeenCalledTimes(1);
  expect(source).toHaveBeenCalledTimes(1);
  upstream.resolve([advisory]);
  expect(await first).toMatchObject({ claims: [{ status: 'supported' }] });
  const next = check(input, place);
  expect(next).not.toBe(first);
  await next;
  expect(extract).toHaveBeenCalledTimes(2);
});

it('keeps distinct messages separate and denies new work at the concurrency limit', async () => {
  const upstream = pendingClaims();
  const extract = vi.fn(() => upstream.promise);
  const check = createCheckService({
    extractor: { model: 'gemini-test', extract },
    source: async () => ({ state: 'reachable', notices: [] }),
    clock: () => now,
  });
  const active = Array.from({ length: 6 }, (_, index) =>
    check({ ...input, message: input.message + index }, place, `client-${index}`),
  );
  expect(check(input, place, 'client-new')).toBeNull();
  expect(extract).toHaveBeenCalledTimes(6);
  upstream.resolve([]);
  await Promise.all(active);
  expect(await check(input, place)).toMatchObject({ claims: [] });
});

it('limits each client separately so one caller cannot spend the shared budget', async () => {
  let time = now;
  const check = createCheckService({
    extractor: { model: 'gemini-test', extract: async () => [] },
    source: async () => ({ state: 'reachable', notices: [] }),
    clock: () => time,
  });
  const message = (index: number) => ({ ...input, message: `${input.message} ${index}` });
  for (let index = 0; index < 4; index += 1) await check(message(index), place, 'client-a');
  expect(check(message(4), place, 'client-a')).toBeNull();
  expect(await check(message(4), place, 'client-b')).toMatchObject({ claims: [] });

  time += 60_000;
  expect(await check(message(5), place, 'client-a')).toMatchObject({ claims: [] });
});
