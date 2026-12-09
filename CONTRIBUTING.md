# Contributing

1. Use Node.js 24 and install dependencies with `npm ci`.
2. Describe the behavior you are changing and the evidence that should stay correct. For a new verification case, include a small synthetic message and a relevant CAP fixture.
3. Run the checks and open a pull request. Include the affected screen and keyboard or mobile evidence for interface changes.

```sh
npm run check
npm run test:dead
npm run test:e2e
```

Use sample messages in issues, tests and screenshots. Keep personal forwards and credentials outside the repository. The archived example works without Gemini credentials. [Test guide](TESTING.md) · [Security reporting](SECURITY.md) · [Code of conduct](CODE_OF_CONDUCT.md)
