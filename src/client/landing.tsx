import { ArrowDown, ArrowRight, ArrowUpRight, FileText, ShieldCheck } from 'lucide-react';
import { SiteFooter, SiteHeader } from './brand.js';

export function Landing() {
  return (
    <div className="landing-page">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="site-width hero-content">
            <div className="hero-copy">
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
      <SiteFooter />
    </div>
  );
}
