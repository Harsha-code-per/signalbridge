import { ArrowRight, CircleAlert, FileText, LoaderCircle, MapPin } from 'lucide-react';
import type { SyntheticEvent } from 'react';
import { MAX_MESSAGE_LENGTH } from '../../shared/contracts.js';
import { districts } from '../../shared/districts.js';

interface MessageFormProps {
  message: string;
  district: string;
  checking: boolean;
  error: string | null;
  quote: string | undefined;
  onMessage: (value: string) => void;
  onDistrict: (value: string) => void;
  onSubmit: (event: SyntheticEvent) => Promise<void>;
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

function DistrictSelect(props: {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <>
      <label htmlFor="district">
        <MapPin size={16} aria-hidden="true" /> District to check
      </label>
      <select
        id="district"
        required
        value={props.value}
        disabled={props.disabled}
        onChange={(event) => {
          props.onChange(event.target.value);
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
    </>
  );
}

/** The paste-and-check panel: message, district, submit, errors and the selected-claim preview. */
export function MessageForm(props: MessageFormProps) {
  const { message, checking, error, quote } = props;
  return (
    <section className="panel input-panel" aria-labelledby="message-title">
      <div className="panel-heading">
        <div>
          <p className="section-label">Forwarded message</p>
          <h2 id="message-title">Message</h2>
        </div>
        <FileText size={23} aria-hidden="true" />
      </div>
      <form onSubmit={(event) => void props.onSubmit(event)}>
        <label htmlFor="message">Paste the forwarded text</label>
        <textarea
          id="message"
          placeholder="Paste a weather message here…"
          value={message}
          minLength={8}
          maxLength={MAX_MESSAGE_LENGTH}
          required
          disabled={checking}
          aria-describedby="message-help message-count"
          onChange={(event) => {
            props.onMessage(event.target.value);
          }}
        />
        <div className="field-help">
          <span id="message-help">Remove names and phone numbers before checking.</span>
          <span id="message-count">
            {message.length}/{MAX_MESSAGE_LENGTH}
          </span>
        </div>
        <DistrictSelect value={props.district} disabled={checking} onChange={props.onDistrict} />
        <button className="button button-yellow check-button" type="submit" disabled={checking}>
          {checking ? 'Checking…' : 'Check live alerts'}{' '}
          {checking ? (
            <LoaderCircle className="spinner" size={17} aria-hidden="true" />
          ) : (
            <ArrowRight size={18} aria-hidden="true" />
          )}
        </button>
      </form>
      {error && (
        <p className="check-error" role="alert">
          <CircleAlert size={19} aria-hidden="true" />
          {error}
        </p>
      )}
      {quote && <MessagePreview text={message.trim()} quote={quote} />}
    </section>
  );
}
