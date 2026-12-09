import { ArrowUpRight, Radio } from 'lucide-react';

function Brand() {
  return (
    <a className="brand" href="/" aria-label="SignalBridge home">
      <span className="brand-mark">
        <Radio size={21} strokeWidth={1.8} aria-hidden="true" />
      </span>
      SignalBridge
    </a>
  );
}

export function SiteHeader({ workspace = false }: { workspace?: boolean }) {
  return (
    <header className="site-header">
      <div className="site-width header-inner">
        <Brand />
        <nav aria-label="Main navigation">
          {workspace ? (
            <a href="/">Home</a>
          ) : (
            <a className="how-link" href="#how-it-works">
              How it works
            </a>
          )}
          <a className="header-cta" href={workspace ? '/check?example' : '/check'}>
            {workspace ? 'View example' : 'Check a message'}{' '}
            <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-width footer-inner">
        <Brand />
        <p>Weather alert verification for communities in India.</p>
        <a href="https://sachet.ndma.gov.in/" target="_blank" rel="noopener noreferrer">
          NDMA SACHET <span className="sr-only">(opens in a new tab)</span>
          <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
