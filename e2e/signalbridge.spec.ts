import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

async function accessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations.map((violation) => violation.id)).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test('the full-screen landing opens the archived source check by keyboard', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Check before you share.' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  const hero = page.getByRole('region', { name: 'Check before you share.' });
  const heroBounds = await hero.boundingBox();
  expect(heroBounds?.y).toBe(0);
  expect(heroBounds?.height).toBeGreaterThanOrEqual(page.viewportSize()?.height ?? 0);
  await expect(hero.getByText('Severe weather verification', { exact: true })).toHaveCount(0);
  await expect(hero.getByText('Archived example', { exact: true })).toHaveCount(0);
  await accessibility(page);

  const example = hero.getByRole('link', { name: 'Try an example' });
  await example.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByText('Archived replay', { exact: true })).toBeVisible();
  await expect(page).toHaveTitle('Check a message — SignalBridge');
  await expect(page.getByText('1 of 2 claims matched an official advisory.')).toBeVisible();
  await expect(
    page.getByText('Baramulla district of Jammu and Kashmir', { exact: true }),
  ).toBeVisible();
  expect(
    await page.getByRole('link', { name: 'View official record' }).getAttribute('href'),
  ).toMatch(/^https:\/\/sachet\.ndma\.gov\.in\//);

  await page.getByRole('button', { name: /Unconfirmed Someone says/ }).click();
  await expect(
    page.getByRole('heading', { name: 'Check with the relevant authority' }),
  ).toBeVisible();
  await expect(page.locator('mark')).toHaveText(
    'Someone says all colleges in Baramulla are closed tomorrow.',
  );
  await accessibility(page);
  expect(errors).toEqual([]);
});

test('workspace sends the selected district and recovers from a live-check error', async ({
  page,
}) => {
  const message = 'An avalanche advisory was issued for Baramulla today.';
  let attempted = 0;
  await page.route('**/api/check', async (route) => {
    expect(route.request().postDataJSON()).toEqual({ district: 'Baramulla', message });
    attempted += 1;
    if (attempted === 1) {
      await route.fulfill({
        status: 502,
        json: { error: 'The live check could not finish. Try again.' },
      });
      return;
    }
    await route.fulfill({
      json: {
        mode: 'live',
        district: 'Baramulla',
        region: 'Jammu and Kashmir',
        checkedAt: '2026-12-09T14:00:00Z',
        model: 'gemini-test',
        sourceStatus: 'reachable',
        claims: [{ quote: message, status: 'unconfirmed', reason: 'no-current-match' }],
      },
    });
  });

  await page.goto('/check');
  await page.getByLabel('Paste the forwarded text').fill(message);
  await page.getByLabel('District to check').selectOption('Baramulla');
  const submit = page.getByRole('button', { name: 'Check live alerts' });
  await submit.click();
  await expect(page.getByRole('alert')).toHaveText('The live check could not finish. Try again.');
  await submit.click();
  await expect(page.getByText('Live check', { exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'The records checked gave no match' }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy briefing' })).toHaveCount(0);
  expect(attempted).toBe(2);
  await accessibility(page);
});

test('copying a replay keeps the archive warning and omits the unconfirmed closure', async ({
  context,
  page,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/check?example');
  await page.getByRole('button', { name: 'Copy briefing' }).click();
  await expect(page.getByText('Briefing copied.')).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('Archived example');
  expect(text).toContain('Official record: https://sachet.ndma.gov.in/');
  expect(text).not.toContain('colleges');
});
