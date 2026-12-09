import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const pages = ['/', '/check', '/check?example'];

// The tests inject style overrides, which the production CSP (correctly) refuses.
test.use({ bypassCSP: true });

async function axeViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations.map((violation) => violation.id);
}

const noOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

/** WCAG 2.2 SC 1.4.10 Reflow: a 320 CSS pixel viewport needs no horizontal scrolling. */
test('every page reflows at 320 pixels wide without losing content', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of pages) {
    await page.goto(path);
    expect(await noOverflow(page), `${path} overflows`).toBe(true);
    expect(await axeViolations(page), path).toEqual([]);
  }
});

/** WCAG 2.2 SC 1.4.12 Text Spacing: user spacing overrides must not clip or overflow content. */
test('content survives the WCAG text-spacing overrides', async ({ page }) => {
  for (const path of pages) {
    await page.goto(path);
    await page.addStyleTag({
      content: `* { line-height: 1.5 !important; letter-spacing: 0.12em !important;
        word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }`,
    });
    expect(await noOverflow(page), `${path} overflows`).toBe(true);
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('body *')]
        .filter((element) => {
          const style = getComputedStyle(element);
          return (
            !element.classList.contains('sr-only') &&
            element.tagName !== 'TEXTAREA' &&
            style.overflowY !== 'visible' &&
            element.scrollHeight > element.clientHeight + 1 &&
            element.clientHeight > 0
          );
        })
        .map((element) => element.tagName + '.' + element.className),
    );
    expect(clipped, `${path} clips text`).toEqual([]);
  }
});

/** WCAG 2.2 SC 2.5.8 Target Size (Minimum): pointer targets are at least 24 by 24 CSS pixels. */
test('every control is at least 24 by 24 pixels', async ({ page }) => {
  for (const path of pages) {
    await page.goto(path);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('a[href], button, select, textarea, input')]
        .filter((element) => element.getClientRects().length > 0)
        .map((element) => ({
          name: element.textContent.trim().slice(0, 30),
          box: element.getBoundingClientRect(),
        }))
        .filter(({ box }) => box.width < 24 || box.height < 24)
        .map(
          ({ name, box }) =>
            `${name} ${String(Math.round(box.width))}x${String(Math.round(box.height))}`,
        ),
    );
    expect(small, path).toEqual([]);
  }
});

/** WCAG 2.1.1, 2.1.2 and 2.4.7: every control is reachable, nothing traps focus, focus is visible. */
test('the checker is fully keyboard operable with a visible focus ring', async ({ page }) => {
  await page.goto('/check');
  const stops: { name: string; ring: boolean }[] = [];
  for (let step = 0; step < 12; step += 1) {
    await page.keyboard.press('Tab');
    const stop = await page.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      if (!element || element === document.body) return null;
      const style = getComputedStyle(element);
      const ring =
        (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0) ||
        style.boxShadow !== 'none';
      const field = element.tagName === 'SELECT' || element.tagName === 'TEXTAREA';
      const label = element.getAttribute('aria-label') ?? element.textContent.trim();
      return { name: field ? element.id : label.slice(0, 30), ring };
    });
    if (!stop) break;
    stops.push(stop);
  }
  const names = stops.map((stop) => stop.name);
  expect(names[0]).toBe('Skip to content');
  expect(names).toEqual(expect.arrayContaining(['Home', 'View example', 'message', 'district']));
  expect(stops.filter((stop) => !stop.ring).map((stop) => stop.name)).toEqual([]);
  // Tabbing past the last control leaves the page instead of trapping focus.
  expect(stops.length).toBeLessThan(12);
});

/**
 * Axe cannot measure text over a photograph. Hide the hero text, screenshot the pixels behind it
 * and check the lightest of them (99th percentile) against the text colour.
 */
test('hero text keeps its contrast over the lightest part of the photograph', async ({
  page,
  context,
}) => {
  await page.goto('/');
  const targets = ['.hero h1', '.hero-summary', '.hero-example', '.hero-scroll'];
  const colours = await page.evaluate(
    (selectors) =>
      selectors.map((selector) => getComputedStyle(document.querySelector(selector)!).color),
    targets,
  );
  await page.addStyleTag({
    content: `${targets.join(',')} { color: transparent !important; text-shadow: none !important;
        text-decoration: none !important; border-color: transparent !important; }
      .hero svg { visibility: hidden !important; }`,
  });
  const decoder = await context.newPage();
  for (const [index, selector] of targets.entries()) {
    const png = await page.locator(selector).first().screenshot();
    const text = colours[index] ?? 'rgb(255, 255, 255)';
    const ratio = await decoder.evaluate(
      async ({ data, textColour }) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const canvas = new OffscreenCanvas(image.width, image.height);
        const context2d = canvas.getContext('2d')!;
        context2d.drawImage(image, 0, 0);
        const pixels = context2d.getImageData(0, 0, image.width, image.height).data;
        const channel = (value: number) => {
          const unit = value / 255;
          return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
        };
        const luminance = (r: number, g: number, b: number) =>
          0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
        const values: number[] = [];
        for (let offset = 0; offset < pixels.length; offset += 4) {
          values.push(luminance(pixels[offset]!, pixels[offset + 1]!, pixels[offset + 2]!));
        }
        values.sort((a, b) => a - b);
        const lightest = values[Math.floor(values.length * 0.99)] ?? 0;
        const [r, g, b] = (textColour.match(/\d+/g) ?? ['255', '255', '255']).map(Number);
        const foreground = luminance(r!, g!, b!);
        return (Math.max(foreground, lightest) + 0.05) / (Math.min(foreground, lightest) + 0.05);
      },
      { data: png.toString('base64'), textColour: text },
    );
    expect(ratio, `${selector} contrast ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(4.5);
  }
});

/** What a screen reader announces: landmarks, heading levels and names are part of the contract. */
test('the landing page exposes the structure a screen reader announces', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('main')).toMatchAriaSnapshot(`
    - region "Check before you share.":
      - heading "Check before you share." [level=1]
      - paragraph
      - link "Check a message"
      - link "Try an example"
      - link "How it works"
    - region "Every claim needs a source.":
      - paragraph: How it works
      - heading "Every claim needs a source." [level=2]
      - article:
        - heading "Paste the forward" [level=3]
        - paragraph
      - article:
        - heading "Check the advisory" [level=3]
        - paragraph
      - article:
        - heading "Share what you can verify" [level=3]
        - paragraph
  `);
  await expect(
    page.getByRole('banner').getByRole('navigation', { name: 'Main navigation' }),
  ).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeVisible();
});

test('the evidence panel announces its status and exposes the selected claim as a definition list', async ({
  page,
}) => {
  await page.goto('/check?example');
  await expect(page.getByRole('region', { name: 'Evidence' })).toMatchAriaSnapshot(`
    - heading "Evidence" [level=2]
    - status: 1 of 2 claims matched an official advisory.
    - group "Claims from the message":
      - button "Advisory found Avalanche advisory for Baramulla on 9 Dec 2026." [pressed]
      - button "Unconfirmed Someone says all colleges in Baramulla are closed tomorrow."
    - heading "Avalanche advisory" [level=3]
    - term: Official area
    - definition: Baramulla district of Jammu and Kashmir
    - link "View official record (opens in a new tab)"
    - button "Copy briefing"
  `);
});
