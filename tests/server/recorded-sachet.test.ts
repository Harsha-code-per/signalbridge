import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseCap } from '../../src/server/adapters/cap.js';
import { verifyClaim } from '../../src/server/features/verification.js';
import { findPlace } from '../../src/shared/districts.js';

/**
 * A real alert recorded from the public SACHET CAP endpoint on 2026-12-09. It proves the parser
 * and verifier agree with the live format, not only with hand-written fixtures.
 */
const url =
  'https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=1796810711594011';
const xml = readFileSync(
  new URL('recorded/sachet-avalanche-baramulla.xml', import.meta.url),
  'utf8',
);

describe('recorded SACHET alert', () => {
  const record = parseCap(xml, url);

  it('parses the update, its supersession reference and the English notice', () => {
    expect(record).toMatchObject({
      id: 'IN-1796810711594011_11',
      sender: 'Jammu-and-Kashmir-SDMA',
      issuedAt: '2026-12-09T10:11:09.000Z',
      supersedes: ['DGRE-Chandigarh,IN-1796810711594011_102'],
    });
    expect(record?.notices[0]).toMatchObject({
      event: 'Avalanche',
      area: 'Baramulla district of Jammu and Kashmir',
      startsAt: '2026-12-09T12:00:00.000Z',
      expiresAt: '2026-12-10T12:00:00.000Z',
    });
  });

  it('supports an avalanche claim for Baramulla while the alert is in force', () => {
    const place = findPlace('Baramulla');
    if (!place || !record) throw new Error('fixture and place must resolve');
    const claim = {
      quote: 'Avalanche advisory for Baramulla',
      kind: 'advisory' as const,
      hazard: 'Avalanche' as const,
      location: 'Baramulla',
      date: '2026-12-09',
      hasUnresolvedContext: false,
    };
    const context = {
      place,
      now: Date.parse('2026-12-09T14:00:00Z'),
      source: { state: 'reachable' as const, notices: record.notices },
    };
    expect(verifyClaim(claim, context)).toMatchObject({ status: 'supported' });
    expect(verifyClaim({ ...claim, hazard: 'Flood' }, context)).toMatchObject({
      status: 'unconfirmed',
      reason: 'no-current-match',
    });
  });
});
