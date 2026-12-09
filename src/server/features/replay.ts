import type { Claim, Evidence } from '../../shared/contracts.js';
import { exampleDistrict } from '../../shared/example.js';
import { findPlace } from '../../shared/districts.js';
import { capRoot } from '../adapters/cap.js';
import { verifyClaim } from './verification.js';
import type { CheckResult } from '../../shared/contracts.js';

const replayTime = Date.parse('2026-12-09T14:00:00Z');
const notice: Evidence = {
  id: 'IN-1796810711594011_11',
  event: 'Avalanche',
  area: 'Baramulla district of Jammu and Kashmir',
  headline:
    'Avalanche with medium danger level is likely to occur above 2500 meters over Baramulla in next 24 hours.',
  sender: 'Jammu-and-Kashmir-SDMA',
  url: new URL('FetchXMLFile?identifier=1796810711594011', capRoot).href,
  issuedAt: '2026-12-09T10:11:09.000Z',
  startsAt: '2026-12-09T12:00:00.000Z',
  expiresAt: '2026-12-10T12:00:00.000Z',
  severity: 'Moderate',
  instruction: null,
};

const sampleClaims: Claim[] = [
  {
    quote: 'Avalanche advisory for Baramulla on 9 Dec 2026.',
    kind: 'advisory',
    hazard: 'Avalanche',
    date: '2026-12-09',
    location: 'Baramulla',
    hasUnresolvedContext: false,
  },
  {
    quote: 'Someone says all colleges in Baramulla are closed tomorrow.',
    kind: 'closure',
    hazard: null,
    date: '2026-12-10',
    location: 'Baramulla',
    hasUnresolvedContext: false,
  },
];

/** An explicitly archived teaching example, processed through the same check as live claims. */
export function replayExample(): CheckResult {
  const place = findPlace(exampleDistrict);
  if (!place) throw new Error('The replay district must be in the coverage catalog');
  const context = {
    place,
    now: replayTime,
    source: { state: 'reachable' as const, notices: [notice] },
  };
  return {
    mode: 'replay',
    checkedAt: new Date(replayTime).toISOString(),
    ...place,
    model: null,
    sourceStatus: 'archive',
    claims: sampleClaims.map((claim) => verifyClaim(claim, context)),
  };
}
