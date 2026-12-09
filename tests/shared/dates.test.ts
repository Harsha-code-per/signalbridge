import { describe, expect, it } from 'vitest';
import { formatIndiaTime, formatReplayTime, indiaDate } from '../../src/shared/dates.js';

describe('India civil dates', () => {
  it('rolls over to the next day at 18:30 UTC, when it is midnight in India', () => {
    expect(indiaDate(Date.parse('2026-12-09T18:29:59Z'))).toBe('2026-12-09');
    expect(indiaDate(Date.parse('2026-12-09T18:30:00Z'))).toBe('2026-12-10');
  });

  it('formats times in IST, with the year only for a replay', () => {
    expect(formatIndiaTime('2026-12-09T12:00:00.000Z')).toMatch(/9 Dec.*5:30.*pm/iu);
    expect(formatIndiaTime('2026-12-09T12:00:00.000Z')).not.toContain('2026');
    expect(formatReplayTime('2026-12-09T14:00:00.000Z')).toContain('2026');
  });
});
