# Efficiency

## Browser

- The hero uses a full-viewport local WebP. Phones request the smaller variant through CSS. Fonts are self-hosted with `font-display: swap`.
- Vite produces fingerprinted CSS and JavaScript. Vercel sends immutable cache headers for these assets. HTTP API responses use `no-store`.
- The archived example loads on demand in the checker and needs no Gemini call.

[Landing styles](src/client/styles.css) · [Build config](vite.config.ts) · [Cache headers](vercel.json)

## Server

| Resource       | Bound or behavior                                                                                                                               |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Gemini         | One extraction per started check, with one retry for transient upstream HTTP errors, a 12-second overall deadline and a 2,400-token output cap. |
| In-flight work | Concurrent requests with the same district and message share a single promise. Completed check results are discarded.                           |
| Throughput     | Each process starts up to 12 checks per minute and runs up to six at a time. Project-wide free Gemini quotas also apply.                        |
| CAP retrieval  | The check fetches up to 24 records, six at a time, under an eight-second source deadline. Successful public lookups can be reused for a minute. |
| Latency        | Claim extraction and advisory retrieval start concurrently. Verification starts once the two results are available.                             |

[Gemini request](src/server/adapters/extraction.ts) · [Request coordination](src/server/features/check-message.ts) · [CAP source](src/server/adapters/source.ts)

## Measure the public build

Run Lighthouse against the landing page and `/check?example` on both mobile and desktop. Compare production assets with the built files and use a real live check to measure model and source behavior. The archive exercises the evidence UI without consuming free inference quota.
