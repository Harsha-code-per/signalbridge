import { describe, expect, it } from 'vitest';
import { findPlace } from '../../src/shared/districts.js';
import type { SourceSnapshot } from '../../src/server/adapters/source.js';
import { verifyClaim } from '../../src/server/features/verification.js';
import { advisory, notice, now } from '../fixtures.js';

const place = findPlace('Baramulla')!;
const reachable: SourceSnapshot = { state: 'reachable', notices: [notice] };
const context = { place, now, source: reachable };

describe('advisory verification', () => {
  it('uses the latest source and returns its conditions verbatim', () => {
    const newer = { ...notice, id: 'newer', issuedAt: '2026-12-09T12:00:00.000Z' };
    const result = verifyClaim(advisory, {
      ...context,
      source: { ...reachable, notices: [notice, newer] },
    });
    expect(result).toMatchObject({ status: 'supported', evidence: newer, date: '2026-12-09' });
  });

  it.each([
    [{ kind: 'closure' } as const, 'outside-scope'],
    [{ hazard: null } as const, 'outside-scope'],
    [{ hasUnresolvedContext: true }, 'unclear-context'],
    [{ location: 'Kupwara' }, 'location-mismatch'],
    [{ date: '2026-12-11' }, 'no-current-match'],
    [{ hazard: 'Flood' } as const, 'no-current-match'],
  ])('withholds confirmation for the claim variation %j', (change, reason) => {
    expect(verifyClaim({ ...advisory, ...change }, context)).toMatchObject({
      status: 'unconfirmed',
      reason,
    });
  });

  it('separates an expired match from an unrelated district', () => {
    const expiresAt = '2026-12-09T13:00:00.000Z';
    expect(
      verifyClaim(advisory, {
        ...context,
        source: { ...reachable, notices: [{ ...notice, expiresAt }] },
      }),
    ).toMatchObject({ reason: 'expired' });
    expect(
      verifyClaim(advisory, {
        ...context,
        source: { ...reachable, notices: [{ ...notice, area: 'New Baramullapur' }] },
      }),
    ).toMatchObject({ reason: 'no-current-match' });
  });

  it.each(['partial', 'unavailable'] as const)(
    'withholds a match when the lookup is %s',
    (state) => {
      expect(
        verifyClaim(advisory, { ...context, source: { state, notices: [notice] } }),
      ).toMatchObject({ reason: 'feed-unavailable' });
    },
  );

  it('uses the latest Indian civil day if no date is given', () => {
    const afterIndiaMidnight = Date.parse('2026-12-09T18:45:00Z');
    expect(verifyClaim(advisory, { ...context, now: afterIndiaMidnight })).toMatchObject({
      status: 'supported',
      date: '2026-12-10',
    });
  });
});
