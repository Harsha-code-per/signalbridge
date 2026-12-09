# Testing

## Verified on December 9, 2026

- 77 unit and API tests and six browser cases passed.
- The configured coverage scope (server modules, the briefing builder, the API client and shared date and district helpers) reached 100% line coverage and 94.9% branch coverage.
- TypeScript, lint, formatting, the production build and Knip passed. The production dependency audit reported zero known vulnerabilities.

## Coverage

| Suite                                             | What it proves                                                                                                                                                                 |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Verification](tests/verification.test.ts)        | A hazard, district and civil date have to match an eligible, unexpired advisory. Unclear, out-of-scope, stale and incomplete cases stay unconfirmed.                           |
| [CAP parser](tests/cap.test.ts)                   | Public actual alerts retain official fields. Ineligible XML is rejected, cancellations withdraw references, and duplicate notice IDs resolve to the newest record.             |
| [Source adapter](tests/source.test.ts)            | Public source lookups are shared and refreshed. Transient errors can recover, and invalid or incomplete lookups yield a safe status.                                           |
| [Gemini boundary](tests/extraction.test.ts)       | Model input includes the message and context. Runtime validation rejects invalid JSON, unsupported quotes, contradictory spans and injected verdict fields.                    |
| [Check coordination](tests/check-message.test.ts) | Identical overlapping checks share inference. Distinct inputs keep their own work, concurrency and each client's share are bounded, and completed responses are discarded.     |
| [Configuration](tests/config.test.ts)             | Defaults apply, an empty key counts as absent, and a malformed `PORT` fails fast.                                                                                              |
| [Briefing](tests/briefing.test.ts)                | The copied text labels the archive, links the official record, includes instructions when present and omits unconfirmed claims.                                                |
| [API client](tests/check-api.test.ts)             | Responses are validated against the contract, the safe server message is surfaced, and unusable error bodies fall back to a generic message.                                   |
| [Dates](tests/dates.test.ts)                      | The Indian civil day rolls over at 18:30 UTC, and times display in IST.                                                                                                        |
| [HTTP](tests/app.test.ts)                         | Origin, content type, size, schema, the shared and per-client request budgets and the archive endpoint return the expected results.                                            |
| [Browser](e2e/signalbridge.spec.ts)               | Desktop and mobile exercise the full-viewport hero, keyboard navigation, the archived case, API error recovery, evidence selection, clipboard output and automated axe checks. |

## Run the checks

```sh
npm ci
npm run check
npm run test:dead
npm audit --omit=dev
npx playwright install chromium
npm run test:e2e
```

CI runs the deterministic suites against a production build without Gemini credentials. A release smoke check exercises the real deployed API with Gemini and SACHET, while the archived replay stays available as a reproducible walkthrough.

To run the independent browser suites against the deployed URL:

```sh
SIGNALBRIDGE_TEST_URL=https://signalbridge-beta.vercel.app npm run test:e2e
```

[Quality checks](.github/workflows/ci.yml) · [Coverage scope and thresholds](vite.config.ts) · [Browser configuration](playwright.config.ts)
