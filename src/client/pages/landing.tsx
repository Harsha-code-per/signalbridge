import { ArrowDown, ArrowRight, ArrowUpRight, FileText, ShieldCheck } from 'lucide-react';
import { SiteFooter, SiteHeader } from '../components/brand.js';

const steps = [
  {
    Icon: FileText,
    title: 'Paste the forward',
    text: 'Gemini pulls out individual claims and keeps the wording you received.',
  },
  {
    Icon: ShieldCheck,
    title: 'Check the advisory',
    text: 'SignalBridge compares the hazard, district and date with official NDMA SACHET records.',
  },
  {
    Icon: ArrowUpRight,
    title: 'Share what you can verify',
    text: 'Copy a briefing with the advisory’s source and validity window.',
  },
];

function Hero() {
  return (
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
  );
}

function HowItWorks() {
  return (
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
          {steps.map(({ Icon, title, text }) => (
            <article key={title}>
              <Icon aria-hidden="true" />
              <div>
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

/** The marketing landing page at /. */
export function Landing() {
  return (
    <div className="landing-page">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">
        <Hero />
        <HowItWorks />
      </main>
      <SiteFooter />
    </div>
  );
}
