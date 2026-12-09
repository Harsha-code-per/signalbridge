import { ArrowUpRight, Check, CircleAlert, CircleHelp, Clipboard, Radio } from 'lucide-react';
import { useState } from 'react';
import type { CheckedClaim, CheckResult, UnconfirmedReason } from '../../shared/contracts.js';
import { formatIndiaTime, formatReplayTime } from '../../shared/dates.js';

const reasons: Record<UnconfirmedReason, { title: string; description: string }> = {
  'outside-scope': {
    title: 'Check with the relevant authority',
    description:
      'SACHET records can corroborate weather advisories. For closures, incidents, or orders, check the authority responsible for that claim.',
  },
  'unclear-context': {
    title: 'The place or date is unclear',
    description: 'Add the district and the original date to the message, then check it again.',
  },
  'location-mismatch': {
    title: 'The message names a different place',
    description: 'Select the district named in the message and run the check again.',
  },
  'no-current-match': {
    title: 'The records checked gave no match',
    description:
      'The records available to this check did not match the hazard, district and day. Check SACHET or your local authority for current updates.',
  },
  expired: {
    title: 'The matching advisory has expired',
    description: 'Check for a newer update from the issuing authority before sharing.',
  },
  'feed-unavailable': {
    title: 'The source check was incomplete',
    description: 'Open SACHET directly or try again before relying on this claim.',
  },
};

const sachetPage = 'https://sachet.ndma.gov.in/';

function statusLabel(claim: CheckedClaim): string {
  return claim.status === 'supported' ? 'Advisory found' : 'Unconfirmed';
}

function briefing(result: CheckResult): string {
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

function CopyBriefing({ result }: { result: CheckResult }) {
  const [copyState, setCopyState] = useState<'ready' | 'copied' | 'manual'>('ready');

  async function copy() {
    try {
      await navigator.clipboard.writeText(briefing(result));
      setCopyState('copied');
    } catch {
      setCopyState('manual');
    }
  }

  return (
    <div className="briefing">
      <button className="button button-navy" type="button" onClick={() => void copy()}>
        <Clipboard size={17} aria-hidden="true" /> Copy briefing
      </button>
      {copyState === 'copied' && <p role="status">Briefing copied.</p>}
      {copyState === 'manual' && (
        <label className="manual-copy">
          Copy this briefing manually
          <textarea readOnly value={briefing(result)} rows={6} />
        </label>
      )}
    </div>
  );
}

function ClaimEvidence({ claim }: { claim: CheckedClaim }) {
  if (claim.status === 'unconfirmed') {
    const reason = reasons[claim.reason];
    return (
      <div className="claim-evidence unconfirmed">
        <h3>
          <CircleHelp size={20} aria-hidden="true" /> {reason.title}
        </h3>
        <p>{reason.description}</p>
        <a className="source-link" href={sachetPage} target="_blank" rel="noopener noreferrer">
          Open SACHET <span className="sr-only">(opens in a new tab)</span>
          <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      </div>
    );
  }

  const { evidence } = claim;
  return (
    <div className="claim-evidence">
      <h3>
        <Check size={21} aria-hidden="true" /> {evidence.event} advisory
      </h3>
      <blockquote>{evidence.headline}</blockquote>
      <dl className="source-facts">
        <div>
          <dt>Official area</dt>
          <dd>{evidence.area}</dd>
        </div>
        <div>
          <dt>Valid (IST)</dt>
          <dd>
            {formatIndiaTime(evidence.startsAt)} – {formatIndiaTime(evidence.expiresAt)}
          </dd>
        </div>
        <div>
          <dt>Issuer</dt>
          <dd>{evidence.sender.replaceAll('-', ' ')}</dd>
        </div>
        {evidence.severity && (
          <div>
            <dt>CAP severity</dt>
            <dd>{evidence.severity}</dd>
          </div>
        )}
      </dl>
      {evidence.instruction && (
        <div className="source-guidance">
          <h4>Official instruction</h4>
          <p>{evidence.instruction}</p>
        </div>
      )}
      <a className="source-link" href={evidence.url} target="_blank" rel="noopener noreferrer">
        View official record <span className="sr-only">(opens in a new tab)</span>
        <ArrowUpRight size={16} aria-hidden="true" />
      </a>
    </div>
  );
}

function ResultHeading({ mode }: { mode: CheckResult['mode'] }) {
  return (
    <div className="panel-heading">
      <div>
        <p className="section-label">Source check</p>
        <h2 id="result-title">Evidence</h2>
      </div>
      <span className={mode === 'replay' ? 'mode-label archive' : 'mode-label'}>
        <Radio size={15} aria-hidden="true" />
        {mode === 'replay' ? 'Archived replay' : 'Live check'}
      </span>
    </div>
  );
}

interface ClaimListProps {
  claims: CheckedClaim[];
  selected: number;
  select: (index: number) => void;
}

function ClaimList({ claims, selected, select }: ClaimListProps) {
  return (
    <div className="claim-list" role="group" aria-label="Claims from the message">
      {claims.map((claim, index) => (
        <button
          key={claim.quote}
          type="button"
          aria-pressed={index === selected}
          onClick={() => {
            select(index);
          }}
        >
          <span
            className={claim.status === 'supported' ? 'claim-icon supported' : 'claim-icon'}
            aria-hidden="true"
          >
            {claim.status === 'supported' ? <Check size={15} /> : <CircleHelp size={15} />}
          </span>
          <span>
            <strong>{statusLabel(claim)}</strong>
            <span>{claim.quote}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

interface ResultsProps extends Omit<ClaimListProps, 'claims'> {
  result: CheckResult;
}

/** The evidence panel: claim list, the selected claim's source, and the copyable briefing. */
export function Results({ result, selected, select }: ResultsProps) {
  const active = result.claims[selected];
  const count = result.claims.filter((claim) => claim.status === 'supported').length;

  return (
    <section className="panel result-panel" aria-labelledby="result-title">
      <ResultHeading mode={result.mode} />
      {result.mode === 'replay' && (
        <p className="archive-notice">
          <CircleAlert size={17} aria-hidden="true" /> Replayed as of{' '}
          {formatReplayTime(result.checkedAt)}. For demonstration only.
        </p>
      )}
      <p className="result-summary" role="status">
        {count} of {result.claims.length} claims matched an official advisory.
      </p>
      {result.claims.length ? (
        <>
          <ClaimList claims={result.claims} selected={selected} select={select} />
          <div aria-live="polite">{active && <ClaimEvidence claim={active} />}</div>
        </>
      ) : (
        <p className="empty-result">
          No checkable claims found. Paste a message that mentions a weather advisory, its location,
          or its date.
        </p>
      )}
      {count > 0 && <CopyBriefing result={result} />}
      <p className="check-meta">
        {result.model ? `Extracted with ${result.model} · ` : ''}
        Checked {formatIndiaTime(result.checkedAt)}
      </p>
    </section>
  );
}
