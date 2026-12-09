import { LoaderCircle, ShieldCheck } from 'lucide-react';

/** The empty evidence panel shown before a result exists and while a check runs. */
export function CheckPlaceholder({ checking }: { checking: boolean }) {
  return (
    <section
      className="panel result-panel placeholder"
      aria-labelledby="result-title"
      aria-busy={checking}
    >
      <div className="panel-heading">
        <div>
          <p className="section-label">Source check</p>
          <h2 id="result-title">Evidence</h2>
        </div>
      </div>
      <div className="placeholder-content" role="status">
        <span className="placeholder-icon">
          {checking ? (
            <LoaderCircle className="spinner" size={30} aria-hidden="true" />
          ) : (
            <ShieldCheck size={30} aria-hidden="true" />
          )}
        </span>
        <h3>{checking ? 'Checking the message' : 'Your evidence will appear here'}</h3>
        <p>
          {checking
            ? 'Reading the claims and checking official alert records.'
            : 'Choose a district and check a message to see which claims have an official advisory behind them.'}
        </p>
      </div>
    </section>
  );
}
