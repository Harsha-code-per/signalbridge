# Architecture

| Boundary                                                 | Responsibility                                                                                          |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| [Browser](../src/client)                                 | Pages compose components; one hook owns the check lifecycle. Reads only the same-origin API.            |
| [Configuration](../src/server/config.ts)                 | Reads and validates the environment once and hands plain values to the rest of the server.              |
| [HTTP](../src/server/app.ts)                             | Rejects invalid and cross-site requests, validates the payload, and maps errors to user-visible states. |
| [Check service](../src/server/features/check-message.ts) | Starts independent Gemini and SACHET requests, shares duplicate in-flight work and bounds usage.        |
| [Verification](../src/server/features/verification.ts)   | Compares claims with official records and returns the evidence or an unconfirmed reason.                |

Server code is grouped by role: `adapters/` wraps outside systems (Gemini, SACHET, CAP), `features/` holds the check use case and the pure verifier, and `config.ts` is the only reader of the environment. The standalone Node server and Vercel function both use the same [runtime composition](../src/server/runtime.ts). Billing-disabled credentials stay in the server environment.

## Claim extraction and verification

The app requests structured Gemini output for each accepted live check, with one bounded retry for transient provider failures. The input schema, model response schema and browser response schema share the types in `src/shared/contracts.ts`. Gemini cannot call tools or choose a source URL. The app either validates the claim spans or returns a recoverable error. The archived replay runs the same verifier with a fixed date, an advisory excerpt and pre-extracted sample claims. [Extraction](../src/server/adapters/extraction.ts)

The deterministic check receives model claims and already-parsed CAP records. It has no database, network or model dependency. It requires the hazard, official area and Indian civil day to agree. The advisory also has to remain unexpired at the moment of the check. The evidence shows the full scope of the CAP record. [Verification](../src/server/features/verification.ts)

## Source integrity and failure states

SACHET may return its listing as HTML or RSS. The fetcher extracts bounded numeric identifiers, reconstructs HTTPS links on the official domain, disables redirects, and validates each XML document. It rejects declarations for external entities and evaluates actual public CAP updates and cancellations. If retrieval is partial or unavailable, the verifier withholds confirmation. [CAP parser](../src/server/adapters/cap.ts) · [Source fetcher](../src/server/adapters/source.ts)

Each server instance caches successful public alert lookups for one minute per supported district, with in-flight requests shared. Live Gemini calls and source retrieval run concurrently. Identical requests that overlap share a single provider call. Only a hash indexes pending work, and the entry is removed as soon as the check finishes. A process-local rate and concurrency limit protect the free demo. The provider enforces project-wide quota across serverless instances. [Check coordination](../src/server/features/check-message.ts)

## Security and privacy

Request bodies have a maximum streamed size and a strict schema. Requests originating from another site receive a 403 response. Production serves assets and the API with a restrictive content security policy. The API key is scoped to the Gemini API and kept in the hosting platform’s sensitive environment configuration. The app keeps no database of user messages. [API tests](../tests/server/app.test.ts) · [Vercel headers](../vercel.json)

## Accessibility and verification

The landing navigation and claim evidence work with native keyboard controls. The workspace uses labeled inputs, visible focus, status announcements, and a readable manual-copy fallback. Reduced motion suppresses animations. Browser tests exercise the archived replay, request error recovery, copy behavior and axe at desktop and mobile viewport sizes. Unit tests cover official evidence selection, CAP cancellation, malformed model output and source failures. [Browser tests](../e2e/signalbridge.spec.ts) · [Test suites](../tests)
