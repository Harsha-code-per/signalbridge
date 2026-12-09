import type {
  CheckedClaim,
  Claim,
  Evidence,
  Hazard,
  UnconfirmedReason,
} from '../shared/contracts.js';
import { indiaDate } from '../shared/dates.js';
import { namesDistrict, type Place } from '../shared/districts.js';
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

/** The reason a claim is outside what a weather advisory can corroborate, if any. */
function scopeProblem(claim: Claim, place: Place): UnconfirmedReason | null {
  if (claim.kind !== 'advisory' || !claim.hazard) return 'outside-scope';
  if (claim.hasUnresolvedContext) return 'unclear-context';
  if (claim.location && !namesDistrict(claim.location, place.district)) return 'location-mismatch';
  return null;
}

/** Confirm only the existence of an official advisory for the matched hazard, district and day. */
export function verifyClaim(claim: Claim, context: CheckContext): CheckedClaim {
  const { quote, hazard } = claim;
  const { place, now, source } = context;
  const problem = scopeProblem(claim, place);
  if (problem || !hazard) return unconfirmed(quote, problem ?? 'outside-scope');
  if (source.state !== 'reachable') return unconfirmed(quote, 'feed-unavailable');

  const date = claim.date ?? indiaDate(now);
  const candidates = source.notices.filter((notice) => appliesTo(notice, place, hazard, date));
  const evidence = candidates
    .filter((notice) => Date.parse(notice.expiresAt) > now)
    .sort((left, right) => right.issuedAt.localeCompare(left.issuedAt))[0];
  if (evidence) return { quote, status: 'supported', hazard, date, evidence };
  return unconfirmed(quote, candidates.length > 0 ? 'expired' : 'no-current-match');
}
