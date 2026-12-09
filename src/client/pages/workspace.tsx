import { SiteFooter, SiteHeader } from '../components/brand.js';
import { CheckPlaceholder } from '../components/check-placeholder.js';
import { MessageForm } from '../components/message-form.js';
import { Results } from '../components/results.js';
import { useCheck } from '../hooks/use-check.js';
import { usePageTitle } from '../hooks/use-page-title.js';

/** The /check page: paste a forward, pick a district, read the evidence. */
export function Workspace() {
  const wantsExample = new URLSearchParams(window.location.search).has('example');
  usePageTitle('Check a message — SignalBridge');
  const check = useCheck(wantsExample);
  const { state, selected } = check;
  const checking = state.status === 'checking';
  const result = state.status === 'complete' ? state.result : null;

  return (
    <div className="workspace-page">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <SiteHeader workspace />
      <main className="site-width workspace" id="main">
        <div className="workspace-title">
          <p className="section-label">Severe weather verification</p>
          <h1>Check a message.</h1>
          <p>Match the claims in a forward against official weather advisories.</p>
        </div>
        <div className="workspace-grid">
          <MessageForm
            message={check.message}
            district={check.district}
            checking={checking}
            error={state.status === 'error' ? state.message : null}
            quote={result?.claims[selected]?.quote}
            onMessage={check.editMessage}
            onDistrict={check.editDistrict}
            onSubmit={check.submit}
          />
          {result ? (
            <Results
              key={result.checkedAt + result.mode}
              result={result}
              selected={selected}
              select={check.select}
            />
          ) : (
            <CheckPlaceholder checking={checking} />
          )}
        </div>
        <p className="workspace-note">
          Pilot coverage includes Punjab, Jammu and Kashmir, and Ladakh. Check the issuing authority
          for time-sensitive instructions.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
