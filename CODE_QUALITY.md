# Code quality

SignalBridge keeps message extraction, official-source retrieval and verification independently testable. The browser receives a typed verdict with evidence or a reason for withholding confirmation.

| Boundary      | Design                                                                                                                                         | Evidence                                                                                                      |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| HTTP          | A Hono adapter validates the body, origin and district before starting a live check.                                                           | [app.ts](src/server/app.ts), [app tests](tests/app.test.ts)                                                   |
| Domain        | Verification consumes a typed claim, place, check time and source snapshot. The same function runs during live checks and the archived replay. | [verification.ts](src/server/verification.ts), [verification tests](tests/verification.test.ts)               |
| Integrations  | Gemini schema and quote validation stay in the extraction module. CAP transport and parsing stay in their respective modules.                  | [extraction.ts](src/server/extraction.ts), [source.ts](src/server/source.ts), [cap.ts](src/server/cap.ts)     |
| Contract      | Zod schemas constrain input, model output and the browser response. Tagged claim outcomes make evidence available only on a supported result.  | [contracts.ts](src/shared/contracts.ts)                                                                       |
| Configuration | One module reads and validates the environment; every other module receives plain values.                                                      | [config.ts](src/server/config.ts), [config tests](tests/config.test.ts)                                       |
| Browser       | Pages compose small components; form state and the check lifecycle live in one hook.                                                           | [pages](src/client/pages), [components](src/client/components), [use-check.ts](src/client/hooks/use-check.ts) |
| Composition   | Local Node and Vercel use one runtime composition. Tests inject an extractor, a source and a clock.                                            | [runtime.ts](src/server/runtime.ts), [Vercel entry](api/index.ts), [test suite](tests/)                       |

Strict TypeScript checks, type-aware strict ESLint (cyclomatic complexity of 10 or less, functions of 60 lines or less, no console), Prettier and Knip run in CI. Vitest enforces minimum coverage across the check, adapter and integration modules. CodeQL scans TypeScript and JavaScript on pushes to `main` and pull requests. [Quality workflow](.github/workflows/ci.yml) · [CodeQL workflow](.github/workflows/codeql.yml)

[Architecture](docs/ARCHITECTURE.md) · [Decision records](docs/DECISIONS.md) · [Test evidence](TESTING.md)
