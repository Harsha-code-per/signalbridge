import type {
  CheckedClaim,
  Claim,
  Evidence,
  Hazard,
  UnconfirmedReason,
} from '../shared/contracts.js';
import { indiaDate } from '../shared/dates.js';
import type { Place } from '../shared/districts.js';
import type { SourceSnapshot } from './source.js';

const names: Record<Hazard, RegExp> = {
  Avalanche: /\bavalanche(?:s)?\b/iu,
  'Heavy snow': /\bheavy snow(?:fall)?\b/iu,
  'Heavy rain': /\bheavy rain(?:fall)?\b/iu,
  Flood: /\b(?:flash |river |urban )?flood(?:ing|s)?\b/iu,
  Thunderstorm: /\bthunderstorm(?:s)?\b/iu,
  Lightning: /\blightning\b/iu,
  'Dense fog': /\b(?:very )?dense fog\b/iu,
  Heatwave: /\bheat\s?wave\b/iu,
  'Cold wave': /\bcold\s?wave\b/iu,
  Cyclone: /\bcyclon(?:e|ic storm)\b/iu,
  'Strong wind': /\bstrong wind(?:s)?\b/iu,
};

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function namesDistrict(value: string, district: string): boolean {
  return ` ${normalize(value)} `.includes(` ${normalize(district)} `);
}

function appliesTo(evidence: Evidence, place: Place, hazard: Hazard, date: string): boolean {
  return (
    names[hazard].test(evidence.event) &&
    namesDistrict(evidence.area, place.district) &&
    indiaDate(Date.parse(evidence.startsAt)) <= date &&
    indiaDate(Date.parse(evidence.expiresAt) - 1) >= date
  );
}

function unconfirmed(quote: string, reason: UnconfirmedReason): CheckedClaim {
  return { quote, status: 'unconfirmed', reason };
}

interface CheckContext {
  place: Place;
  now: number;
  source: SourceSnapshot;
}

/** Confirm only the existence of an official advisory for the matched hazard, district and day. */
export function verifyClaim(claim: Claim, context: CheckContext): CheckedClaim {
  const { quote, hazard, location, hasUnresolvedContext } = claim;
  const { place, now, source } = context;
  if (claim.kind !== 'advisory' || !hazard) return unconfirmed(quote, 'outside-scope');
  if (hasUnresolvedContext) return unconfirmed(quote, 'unclear-context');
  if (location && !namesDistrict(location, place.district)) {
    return unconfirmed(quote, 'location-mismatch');
  }

  const date = claim.date ?? indiaDate(now);
  const candidates = source.notices.filter((notice) => appliesTo(notice, place, hazard, date));
  const active = candidates
    .filter((notice) => Date.parse(notice.expiresAt) > now)
    .sort((left, right) => right.issuedAt.localeCompare(left.issuedAt));

  const evidence = active[0];
  if (evidence && source.state === 'reachable') {
    return { quote, status: 'supported', hazard, date, evidence };
  }
  if (source.state !== 'reachable') return unconfirmed(quote, 'feed-unavailable');
  return unconfirmed(quote, candidates.length > 0 ? 'expired' : 'no-current-match');
}
