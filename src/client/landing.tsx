import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  Check,
  CircleHelp,
  FileText,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import { SiteFooter, SiteHeader } from './brand.js';

const exampleClaims = [
  {
    title: 'Avalanche advisory in Baramulla',
    status: 'Advisory found',
    detail:
      'The official record names Baramulla and limits the advisory to areas above 2,500 metres.',
    url: 'https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=1796810711594011',
  },
  {
    title: 'All colleges are closed tomorrow',
    status: 'Unconfirmed',
    detail:
      'The weather advisory contains no campus closure notice. Check the college’s own announcement.',
    url: '',
  },
] as const;

function EvidencePreview() {
  const [selection, select] = useState(0);
  const active = exampleClaims[selection] ?? exampleClaims[0];
  return (
    <div className="evidence-preview">
      <div className="preview-top">
        <Radio size={15} aria-hidden="true" /> Archived example
      </div>
      <div className="preview-choices" role="group" aria-label="Choose a claim to inspect">
        {exampleClaims.map((claim, index) => (
          <button
            key={claim.title}
            type="button"
            aria-pressed={index === selection}
            onClick={() => select(index)}
          >
            {index === 0 ? (
              <Check size={17} aria-hidden="true" />
            ) : (
              <CircleHelp size={17} aria-hidden="true" />
            )}
            <span>{claim.title}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        ))}
      </div>
      <div className="preview-result" aria-live="polite">
        <span
          className={selection === 0 ? 'preview-status supported' : 'preview-status unresolved'}
        >
          {active.status}
        </span>
        <p>{active.detail}</p>
        {active.url && (
          <a href={active.url} target="_blank" rel="noreferrer">
            View official record <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        )}
      </div>
    </div>
  );
}

export function Landing() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="hero-shell">
        <SiteHeader />
        <main id="main">
          <section className="hero" aria-labelledby="hero-title">
            <div className="site-width hero-content">
              <div className="hero-copy">
                <p className="hero-tag">
                  <span /> Severe weather verification
                </p>
                <h1 id="hero-title">
                  Check before
                  <br />
                  you share.
                </h1>
                <p className="hero-summary">
                  Turn a forwarded weather message into a briefing backed by official alerts.
                </p>
                <div className="hero-actions">
                  <a className="button button-yellow" href="/check">
                    Check a message <ArrowRight size={19} aria-hidden="true" />
                  </a>
                  <a className="hero-example" href="/check?example">
                    Try an example <ArrowUpRight size={17} aria-hidden="true" />
                  </a>
                </div>
              </div>
              <EvidencePreview />
              <a className="hero-scroll" href="#how-it-works">
                <ArrowDown size={17} aria-hidden="true" />
                <span>How it works</span>
              </a>
            </div>
          </section>
          <section className="how-section" id="how-it-works" aria-labelledby="how-title">
            <div className="site-width how-inner">
              <div className="how-intro">
                <p className="section-label">How it works</p>
                <h2 id="how-title">
                  Every claim
                  <br />
                  needs a source.
                </h2>
              </div>
              <div className="steps">
                <article>
                  <FileText aria-hidden="true" />
                  <div>
                    <h3>Paste the forward</h3>
                    <p>Gemini pulls out individual claims and keeps the wording you received.</p>
                  </div>
                </article>
                <article>
                  <ShieldCheck aria-hidden="true" />
                  <div>
                    <h3>Check the advisory</h3>
                    <p>
                      SignalBridge compares the hazard, district and date with official NDMA SACHET
                      records.
                    </p>
                  </div>
                </article>
                <article>
                  <ArrowUpRight aria-hidden="true" />
                  <div>
                    <h3>Share what you can verify</h3>
                    <p>Copy a briefing with the advisory’s source and validity window.</p>
                  </div>
                </article>
              </div>
            </div>
          </section>
        </main>
      </div>
      <SiteFooter />
    </>
  );
}
