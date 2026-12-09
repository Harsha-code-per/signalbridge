import { expect, test } from '@playwright/test';

declare global {
  interface Window {
    cspViolations?: string[];
  }
}

test('real use of the app triggers no content security policy violation', async ({ page }) => {
  await page.addInitScript(() => {
    window.cspViolations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.cspViolations?.push(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  await page.route('**/api/check', (route) =>
    route.fulfill({ status: 429, json: { error: 'Live checking is busy.' } }),
  );
  for (const path of ['/', '/check?example']) {
    await page.goto(path);
    await page.getByRole('heading', { level: 1 }).waitFor();
  }
  await page.goto('/check');
  await page.getByLabel('Paste the forwarded text').fill('Avalanche advisory for Baramulla today');
  await page.getByLabel(/District to check/u).selectOption('Baramulla');
  await page.getByRole('button', { name: /Check live alerts/u }).click();
  await expect(page.getByRole('alert')).toContainText('Live checking is busy.');
  expect(await page.evaluate(() => window.cspViolations)).toEqual([]);
});

test('pages and the API are served with the security headers', async ({ request }) => {
  for (const path of ['/', '/check', '/api/health', '/api/example']) {
    const headers = (await request.get(path)).headers();
    expect(headers['content-security-policy'], path).toContain("default-src 'none'");
    expect(headers['content-security-policy'], path).toContain("frame-ancestors 'none'");
    expect(headers['x-content-type-options'], path).toBe('nosniff');
    expect(headers['referrer-policy'], path).toBe('no-referrer');
    expect(headers['permissions-policy'], path).toContain('camera=()');
    expect(headers['cross-origin-opener-policy'], path).toBe('same-origin');
  }
  const api = (await request.get('/api/health')).headers();
  expect(api['cache-control']).toBe('no-store');
});

test('the API refuses cross-site, oversized and malformed requests without a server error', async ({
  request,
}) => {
  const post = (data: string, headers: Record<string, string> = {}) =>
    request.post('/api/check', {
      data,
      headers: { 'Content-Type': 'application/json', ...headers },
    });
  expect((await post('{}', { Origin: 'https://evil.example' })).status()).toBe(403);
  expect((await post('x'.repeat(13_000))).status()).toBe(413);
  expect((await post('{not json')).status()).toBe(400);
  expect((await post('{"message":"short","district":"Baramulla"}')).status()).toBe(400);
  expect(
    (await post('{"message":"Avalanche advisory today","district":"Atlantis"}')).status(),
  ).toBe(400);
});
