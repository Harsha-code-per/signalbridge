import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env['SIGNALBRIDGE_TEST_URL'] || 'http://127.0.0.1:4173';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  use: {
    baseURL,
    trace: 'retain-on-failure',
    reducedMotion: 'reduce',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  ...(process.env['SIGNALBRIDGE_TEST_URL']
    ? {}
    : {
        webServer: { command: 'npm start', url: baseURL, env: { PORT: '4173' }, timeout: 25_000 },
      }),
});
