# Security and privacy

## Trust boundaries

| Boundary               | Enforcement                                                                                                                                                                                                                                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Browser to application | A 12,000-byte body limit precedes JSON parsing. The API rejects browser requests from other sites and validates media type and payload schema. The message can contain up to 1,800 characters and the district must be supported.          |
| Application to Gemini  | The selected district, local date and forwarded text are passed as structured data. System instructions treat the forward as untrusted. Schema validation and exact-span checks reject unsupported model output.                           |
| Application to SACHET  | Numeric CAP identifiers form fixed HTTPS URLs on the official host. Retrieval rejects redirects and bounds response size, request count and time. The XML parser rejects entity and document-type declarations.                            |
| Application to browser | The response schema constrains evidence URLs to the official CAP endpoint. Browser text is rendered through React. Production uses restrictive CSP, frame protection, content-type protection, permission limits and a no-referrer policy. |

[HTTP and headers](src/server/app.ts) · [Model boundary](src/server/adapters/extraction.ts) · [CAP parser](src/server/adapters/cap.ts) · [Vercel configuration](vercel.json)

## Verified in the browser

`e2e/hardening.spec.ts` checks, against the production build: the CSP, `nosniff`, referrer, permissions and opener headers on pages and API responses; zero CSP violations while using the app; and 403, 413 and 400 (never 5xx) for cross-site, oversized and malformed or unknown-district requests. A unit test also fails if the CSP in `app.ts` and `vercel.json` ever differ.

## Credentials and data

The Gemini credential stays in the server environment. The production key is restricted to the Gemini API and belongs to a billing-disabled project. The app sends message text to Gemini for extraction and keeps no database or completed-message cache. People should remove personal details before checking a forward.

A process-local budget limits new inference work: four checks per client per minute (the client is the last `X-Forwarded-For` hop the platform proxy adds), twelve in total, and six running at once. One caller therefore cannot spend the shared free-tier quota. Identical overlapping requests share one operation. The shared source cache stores public CAP records. Runtime diagnostics record error categories, status codes and counts. The application excludes forwarded text, provider response bodies and credentials from those logs. [Check service](src/server/features/check-message.ts) · [Logger](src/server/lib/logger.ts)

## Reporting a vulnerability

Report security issues privately to the repository maintainer. Include the affected version, reproduction steps and impact. Redact credentials and personal information. Use GitHub’s **Report a vulnerability** option when available. [Repository security tab](https://github.com/Harsha-code-per/signalbridge/security)
