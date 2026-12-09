# Testing

## Quality gates

`npm run check` runs the type check, strict lint, the unit and component suites with enforced coverage thresholds (lines 95%, branches 90%, functions 95%) and the production build. CI also runs Knip, the production dependency audit and the browser suite. Run `npm run test:coverage` for the current numbers instead of trusting a figure written here.

## Live evidence

[docs/evidence/live-check-baramulla.json](docs/evidence/live-check-baramulla.json) is the unedited response from the deployed app on December 9, 2026: real Gemini claim extraction and a real SACHET record, verified by the same code the tests exercise. `npm run smoke -- <url> --live` reproduces it.

## Coverage

| Suite                                                         | What it proves                                                                                                                                                                 |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Verification](tests/server/verification.test.ts)             | A hazard, district and civil date have to match an eligible, unexpired advisory. Unclear, out-of-scope, stale and incomplete cases stay unconfirmed.                           |
| [CAP parser](tests/server/cap.test.ts)                        | Public actual alerts retain official fields. Ineligible XML is rejected, cancellations withdraw references, and duplicate notice IDs resolve to the newest record.             |
| [Source adapter](tests/server/source.test.ts)                 | Public source lookups are shared and refreshed. Transient errors can recover, and invalid or incomplete lookups yield a safe status.                                           |
| [Gemini boundary](tests/server/extraction.test.ts)            | Model input includes the message and context. Runtime validation rejects invalid JSON, unsupported quotes, contradictory spans and injected verdict fields.                    |
| [Check coordination](tests/server/check-message.test.ts)      | Identical overlapping checks share inference. Distinct inputs keep their own work, concurrency and each client's share are bounded, and completed responses are discarded.     |
| [Configuration](tests/server/config.test.ts)                  | Defaults apply, an empty key counts as absent, and a malformed `PORT` fails fast.                                                                                              |
| [Briefing](tests/client/briefing.test.ts)                     | The copied text labels the archive, links the official record, includes instructions when present and omits unconfirmed claims.                                                |
| [API client](tests/client/check-api.test.ts)                  | Responses are validated against the contract, the safe server message is surfaced, and unusable error bodies fall back to a generic message.                                   |
| [Recorded SACHET alert](tests/server/recorded-sachet.test.ts) | A real alert captured from the public CAP endpoint parses, carries its supersession reference, and supports or rejects claims through the same verifier.                       |
| [Components and hook](tests/client)                           | The evidence panel, message form, error boundary and `useCheck` lifecycle: selection, copy and manual-copy fallback, safe error messages, example loading and reset on edit.   |
| [Dates](tests/shared/dates.test.ts)                           | The Indian civil day rolls over at 18:30 UTC, and times display in IST.                                                                                                        |
| [HTTP](tests/server/app.test.ts)                              | Origin, content type, size, schema, the shared and per-client request budgets and the archive endpoint return the expected results.                                            |
| [Browser](e2e/signalbridge.spec.ts)                           | Desktop and mobile exercise the full-viewport hero, keyboard navigation, the archived case, API error recovery, evidence selection, clipboard output and automated axe checks. |

## Browser checks

Playwright runs every spec on a desktop and a phone viewport: the user flows, `accessibility.spec.ts` (see [ACCESSIBILITY.md](ACCESSIBILITY.md)) and `hardening.spec.ts` (see [SECURITY.md](SECURITY.md)).

## Run the checks

```sh
npm ci
npm run check
npm run test:dead
npm audit --omit=dev
npx playwright install chromium
npm run test:e2e
```

CI runs the deterministic suites against a production build without Gemini credentials. `npm run smoke -- <url>` probes a deployed instance (health, archived replay and the 400, 403 and 415 guards). Add `--live` for one real Gemini and SACHET check. The archived replay stays available as a reproducible walkthrough.

To run the independent browser suites against the deployed URL:

```sh
SIGNALBRIDGE_TEST_URL=https://signalbridge-beta.vercel.app npm run test:e2e
```

[Quality checks](.github/workflows/ci.yml) · [Coverage scope and thresholds](vite.config.ts) · [Browser configuration](playwright.config.ts)
