import { describe, expect, it } from 'vitest';
import { briefing } from '../../src/client/briefing.js';
import type { CheckResult } from '../../src/shared/contracts.js';
import { replayExample } from '../../src/server/features/replay.js';

function liveResult(instruction: string | null): CheckResult {
  const replay = replayExample();
  return {
    ...replay,
    mode: 'live',
    claims: replay.claims.map((claim) =>
      claim.status === 'supported'
        ? { ...claim, evidence: { ...claim.evidence, instruction } }
        : claim,
    ),
  };
}

describe('briefing', () => {
  it('labels the archive, quotes the official record and omits unconfirmed claims', () => {
    const text = briefing(replayExample());
    expect(text).toContain('Archived example — do not use as a current alert');
    expect(text).toContain('Weather advisory briefing • Baramulla, Jammu and Kashmir');
    expect(text).toContain('Official record: https://sachet.ndma.gov.in/');
    expect(text).toContain('(IST)');
    expect(text).toContain('1 unconfirmed claim(s) omitted.');
    expect(text).not.toContain('colleges');
  });

  it('includes the official instruction for a live result when the record has one', () => {
    const text = briefing(liveResult('Avoid avalanche paths.'));
    expect(text).toContain('Official instruction: Avoid avalanche paths.');
    expect(text).not.toContain('Archived example');
  });

  it('leaves the instruction line out when the record has none', () => {
    expect(briefing(liveResult(null))).not.toContain('Official instruction');
  });
});
