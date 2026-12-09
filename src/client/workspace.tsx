import { ArrowRight, CircleAlert, FileText, LoaderCircle, MapPin, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { CheckResult } from '../shared/contracts.js';
import { MAX_MESSAGE_LENGTH } from '../shared/contracts.js';
import { districts } from '../shared/districts.js';
import { exampleDistrict, exampleMessage } from '../shared/example.js';
import { SiteFooter, SiteHeader } from './brand.js';
import { loadExample, runCheck } from './check-api.js';
import { Results } from './results.js';

type State =
  | { status: 'idle' | 'checking' }
  | { status: 'error'; message: string }
  | { status: 'complete'; result: CheckResult };

function CheckPlaceholder({ checking }: { checking: boolean }) {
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

function MessagePreview({ text, quote }: { text: string; quote: string }) {
  const index = text.indexOf(quote);
  if (index < 0) return null;
  return (
    <div className="message-preview">
      <h3>Selected claim in your message</h3>
      <p>
        {text.slice(0, index)}
        <mark>{quote}</mark>
        {text.slice(index + quote.length)}
      </p>
    </div>
  );
}

export function Workspace() {
  const wantsExample = new URLSearchParams(window.location.search).has('example');
  const [message, setMessage] = useState(wantsExample ? exampleMessage : '');
  const [district, setDistrict] = useState(wantsExample ? exampleDistrict : '');
  const [selected, setSelected] = useState(0);
  const [state, setState] = useState<State>(
    wantsExample ? { status: 'checking' } : { status: 'idle' },
  );

  useEffect(() => {
    if (!wantsExample) return;
    const controller = new AbortController();
    void loadExample(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setState({ status: 'complete', result });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setState({
            status: 'error',
            message: 'The archived example could not load. Try opening it again.',
          });
      });
    return () => controller.abort();
  }, [wantsExample]);

  function reset() {
    setSelected(0);
    setState({ status: 'idle' });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSelected(0);
    setState({ status: 'checking' });
    try {
      const result = await runCheck({ message: message.trim(), district });
      setState({ status: 'complete', result });
    } catch (error) {
      const description =
        error instanceof Error && error.name === 'Error'
          ? error.message
          : 'The check took too long or lost its connection. Try again.';
      setState({ status: 'error', message: description });
    }
  }

  const checking = state.status === 'checking';
  const result = state.status === 'complete' ? state.result : null;
  const quote = result?.claims[selected]?.quote;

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
          <section className="panel input-panel" aria-labelledby="message-title">
            <div className="panel-heading">
              <div>
                <p className="section-label">Forwarded message</p>
                <h2 id="message-title">Message</h2>
              </div>
              <FileText size={23} aria-hidden="true" />
            </div>
            <form onSubmit={(event) => void submit(event)}>
              <label htmlFor="message">Paste the forwarded text</label>
              <textarea
                id="message"
                placeholder="Paste a weather message here…"
                value={message}
                minLength={8}
                maxLength={MAX_MESSAGE_LENGTH}
                required
                disabled={checking}
                aria-describedby="message-help"
                onChange={(event) => {
                  setMessage(event.target.value);
                  reset();
                }}
              />
              <div className="field-help">
                <span id="message-help">Remove names and phone numbers before checking.</span>
                <span>
                  {message.length}/{MAX_MESSAGE_LENGTH}
                </span>
              </div>
              <label htmlFor="district">
                <MapPin size={16} aria-hidden="true" /> District to check
              </label>
              <select
                id="district"
                required
                value={district}
                disabled={checking}
                onChange={(event) => {
                  setDistrict(event.target.value);
                  reset();
                }}
              >
                <option value="">Choose a district</option>
                {Object.entries(districts).map(([region, names]) => (
                  <optgroup key={region} label={region}>
                    {names.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <button
                className="button button-yellow check-button"
                type="submit"
                disabled={checking}
              >
                {checking ? 'Checking…' : 'Check live alerts'}{' '}
                {checking ? (
                  <LoaderCircle className="spinner" size={17} aria-hidden="true" />
                ) : (
                  <ArrowRight size={18} aria-hidden="true" />
                )}
              </button>
            </form>
            {state.status === 'error' && (
              <p className="check-error" role="alert">
                <CircleAlert size={19} aria-hidden="true" />
                {state.message}
              </p>
            )}
            {quote && <MessagePreview text={message.trim()} quote={quote} />}
          </section>
          {result ? (
            <Results
              key={result.checkedAt + result.mode}
              result={result}
              selected={selected}
              select={setSelected}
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
