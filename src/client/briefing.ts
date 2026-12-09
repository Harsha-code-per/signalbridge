import type { CheckResult } from '../shared/contracts.js';
import { formatIndiaTime } from '../shared/dates.js';

/** The plain-text briefing a coordinator copies: supported advisories only, with official links. */
export function briefing(result: CheckResult): string {
  const supported = result.claims.filter((claim) => claim.status === 'supported');
  const archiveLabel =
    result.mode === 'replay' ? 'Archived example — do not use as a current alert\n' : '';
  const heading = `${archiveLabel}Weather advisory briefing • ${result.district}, ${result.region}`;
  const entries = supported.map(({ evidence }) =>
    [
      evidence.headline,
      `Validity (IST): ${formatIndiaTime(evidence.startsAt)} to ${formatIndiaTime(evidence.expiresAt)}`,
      evidence.instruction ? `Official instruction: ${evidence.instruction}` : '',
      `Official record: ${evidence.url}`,
    ]
      .filter(Boolean)
      .join('\n'),
  );
  const omitted = result.claims.length - supported.length;
  return [heading, ...entries, omitted ? `${String(omitted)} unconfirmed claim(s) omitted.` : '']
    .filter(Boolean)
    .join('\n\n');
}
