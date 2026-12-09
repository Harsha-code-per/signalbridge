# SignalBridge

**Check before you share.** SignalBridge checks forwarded severe-weather claims against official NDMA alerts and gives coordinators a sourced briefing they can pass on.

[Open SignalBridge](https://signalbridge-beta.vercel.app/) · [Try the archived example](https://signalbridge-beta.vercel.app/check?example)

[![CI](https://github.com/Harsha-code-per/signalbridge/actions/workflows/ci.yml/badge.svg)](https://github.com/Harsha-code-per/signalbridge/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Harsha-code-per/signalbridge/actions/workflows/codeql.yml/badge.svg)](https://github.com/Harsha-code-per/signalbridge/actions/workflows/codeql.yml)
[![MIT license](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

Built for PromptWars × Macbease, **From Chaos to Action: The Gemini Life Bridge**.

![SignalBridge landing page with the full-screen storm photograph and links to check a forward or try the archive](docs/images/landing.jpg)

[How it works](#how-the-solution-works) · [Run locally](#run-and-verify) · [Evaluation map](#evaluation-map) · [License](#license)

## Chosen vertical

A hostel coordinator receives a forward claiming there is an avalanche advisory and that all colleges have closed. The first claim can be checked against a weather alert. The closure calls for a separate notice from the college. SignalBridge keeps both claims visible and gives each its own outcome.

| Brief requirement                  | Product behavior                                                                                                               | Implementation                                                                                                     |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| Understand messy real-world input  | Paste a forward and select the district. Gemini extracts separate claims with exact message spans and date context.            | [Gemini extraction](src/server/adapters/extraction.ts)                                                             |
| Produce structured output          | Inspect each claim’s source, official area, validity window and instructions. Copy the supported briefing.                     | [Response contract](src/shared/contracts.ts), [evidence UI](src/client/components/results.tsx)                     |
| Verify before suggesting action    | An independent check matches the source’s hazard, district and date. Expired, unclear and unsupported claims stay unconfirmed. | [Verification](src/server/features/verification.ts), [CAP parser](src/server/adapters/cap.ts)                      |
| Be accessible, secure and deployed | Keyboard-first form, responsive evidence, reduced motion, same-origin API and server-only free-tier Gemini credentials.        | [Browser tests](e2e/signalbridge.spec.ts), [HTTP boundary](src/server/app.ts), [Vercel configuration](vercel.json) |

## Approach and logic

```mermaid
flowchart LR
  Message["Forward and district"] --> Gemini["Gemini structured claim extraction"]
  SACHET["NDMA SACHET"] --> CAP["Public CAP records"]
  Gemini --> Check["Hazard, district and date match"]
  CAP --> Check
  Check --> Result["Evidence or unconfirmed outcome"]
  Result --> Briefing["Copy supported briefing"]
```

- **Understand the forward.** Gemini receives the text, selected district and the current Indian civil date. It returns a typed claim kind, hazard, location, date, and verbatim quote. Runtime validation rejects malformed output and quotes or locations absent from the message.
- **Check independent evidence.** SignalBridge loads a bounded set of SACHET records, prioritizing links that name the district. The parser considers actual public CAP notices, preserves only English alert text, and applies update and cancellation references found in the retrieved set.
- **Share a scoped result.** The verifier checks the official event category, district in CAP area text, civil date and expiry. A match confirms the existence of an advisory with the scope shown in the evidence. The source headline and instruction stay verbatim in the briefing.

## How the solution works

1. At `/check`, paste a forward and select a supported district.
2. Select **Check live alerts**. Gemini extracts claims while the server retrieves the relevant SACHET records.
3. Choose a claim to see its original wording and related evidence. When a qualifying advisory is available, **Copy briefing** includes its official link and validity window.
4. **View example** opens an archived December 9, 2026 walkthrough. It uses an archived public advisory excerpt and pre-extracted sample claims. The same verifier runs at the replay timestamp. The replay and copied briefing both identify the archive.

![Archived Baramulla example showing a supported avalanche advisory, the unconfirmed closure claim and the linked evidence](docs/images/evidence.jpg)

| Endpoint           | Contract                                                                                                                           |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/check`  | Accepts `{"message":"…","district":"Baramulla"}`. Returns a tagged result with typed evidence or one reason per unconfirmed claim. |
| `GET /api/example` | Returns the archived replay and works when the model quota is unavailable.                                                         |
| `GET /api/health`  | Returns process status and whether a Gemini key is configured.                                                                     |

## Google services

Gemini 3.5 Flash-Lite performs structured claim extraction using the official Google Gen AI SDK. The public demo uses a key in a dedicated Google project with billing disabled. The official evidence comes from NDMA SACHET and the site runs on Vercel Hobby.

## Assumptions and limits

- District-level pilot for Punjab, Jammu and Kashmir, and Ladakh. Place names that cannot be matched to CAP area text stay unconfirmed. An advisory can cover smaller areas or impose elevation limits. Read the source’s exact scope before relaying it.
- SACHET is authoritative for the advisories it publishes. Campus closures, reports of a hazard already occurring, and instructions outside the matched alert go to the relevant local authority. An incomplete check gives no conclusion about local safety.
- The national listing and bounded document sample limit coverage. Supported results require a completed source fetch and an unexpired record. Alert changes may take up to the one-minute cache window to appear.
- The app does not persist forwarded text. Gemini receives the text to perform the check under Google’s free-tier terms. Remove personal details before submitting. Rate limits on the free API can make live checks temporarily unavailable.

## Run and verify

Use Node.js 24 and npm.

```sh
npm ci
cp .env.example .env
npm run build
npm start
```

Set `GEMINI_API_KEY` in the local ignored `.env` to enable live extraction. The replay works without a key. `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite` and must be a Gemini model id. `CHECKS_PER_MINUTE`, `CHECKS_PER_CLIENT` and `PARALLEL_CHECKS` tune the rate budgets (defaults 12, 4 and 6). `npm run smoke -- <url>` probes a deployment. The standalone Node server listens on `PORT`, default `8080`.

```sh
npm run check
npx playwright install chromium
npm run test:e2e
npm audit --omit=dev
npx knip
```

## Evaluation map

| Review area       | Detailed evidence                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------ |
| Code quality      | [Code quality](CODE_QUALITY.md), [architecture](docs/ARCHITECTURE.md), [decision records](docs/DECISIONS.md) |
| Security          | [Security and privacy](SECURITY.md)                                                                          |
| Efficiency        | [Efficiency](EFFICIENCY.md)                                                                                  |
| Testing           | [Test matrix and commands](TESTING.md)                                                                       |
| Accessibility     | [Accessibility](ACCESSIBILITY.md)                                                                            |
| Problem alignment | [Requirement-by-requirement mapping](PROBLEM_ALIGNMENT.md)                                                   |

[Contributing](CONTRIBUTING.md) · [Code of conduct](CODE_OF_CONDUCT.md)

## Deploy

Link this repository on Vercel using the detected Vite settings, add the billing-disabled Gemini project’s `GEMINI_API_KEY` as a sensitive production variable, and deploy to the Hobby plan. [Configuration](vercel.json)

## Sources and assets

- [National Disaster Management Authority SACHET portal and CAP integration guide](https://sachet.ndma.gov.in/CapFeed)
- [Archived Baramulla advisory](https://sachet.ndma.gov.in/cap_public_website/FetchXMLFile?identifier=1796810711594011)
- [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output)
- [Storm artwork and font attribution](docs/artwork.md)

## License

The application and repository documentation are available under the [MIT License](LICENSE). The bundled fonts carry their own [SIL Open Font licenses](docs/artwork.md#artwork).
