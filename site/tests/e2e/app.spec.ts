import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { makePng } from './fixtures';

declare global {
  interface Window {
    imageTestBitmaps: ImageBitmap[];
  }
}

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

const TOOL_SLUGS = [
  'compress',
  'resize',
  'crop',
  'convert',
  'passport-photo',
  'exif',
  'background-remove',
  'ocr',
  'alt-text',
  'generate',
  'qr',
  'qr-scan',
] as const;

const ROUTES = ['/', ...TOOL_SLUGS.map((s) => `/${s}/`), '/privacy/'];

async function expectNoSeriousViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  const severe = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(severe.map((v) => `${v.impact} ${v.id}: ${v.nodes.length}`)).toEqual([]);
}

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

for (const route of ROUTES) {
  test(`smoke: ${route} loads cleanly and passes axe`, async ({ page }) => {
    const errors = trackErrors(page);
    const response = await page.goto(`/images${route}`);
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();
    const expected = route === '/' ? 'https://oriz.in/images/' : `https://oriz.in/images${route}`;
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', expected);
    if (route !== '/' && route !== '/privacy/') {
      const types = await page
        .locator('script[type="application/ld+json"]')
        .evaluateAll((nodes) => nodes.map((n) => JSON.parse(n.textContent ?? '{}')['@type'] as string));
      expect(types).toEqual(expect.arrayContaining(['WebApplication', 'HowTo', 'FAQPage', 'BreadcrumbList']));
    }
    await expectNoSeriousViolations(page);
    expect(errors).toEqual([]);
  });
}

test('smoke: unknown route renders the 404 page', async ({ page }) => {
  const response = await page.goto('/images/does-not-exist/');
  expect(response?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveText('Page not found');
  await expectNoSeriousViolations(page);
});

test('sidebar links keep the /images base path', async ({ page }) => {
  await page.goto('/images/');
  await page.getByRole('link', { name: 'QR generator' }).first().click();
  await expect(page).toHaveURL(/\/images\/qr\/$/);
});

test('compress flow: hits a 40 KB target and downloads a JPEG', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/images/compress/');
  await page.getByTestId('file-input').setInputFiles({
    name: 'noise.png',
    mimeType: 'image/png',
    buffer: makePng(900, 700),
  });
  await expect(page.getByTestId('result-list')).toContainText('noise.png');
  await page.getByLabel('Max size (KB)').fill('40');
  await page.getByRole('button', { name: /^Compress/ }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe('noise-40kb.jpg');
  const bytes = readFileSync(await download.path());
  expect(bytes.length).toBeLessThanOrEqual(40 * 1024);
  expect(bytes.subarray(0, 2).toString('hex')).toBe('ffd8');
  expect(errors).toEqual([]);
});

test('passport photo: IBPS preset builds a 20-50 KB-capped JPG', async ({ page }) => {
  await page.goto('/images/passport-photo/');
  await page.getByTestId('file-input').setInputFiles({
    name: 'face.png',
    mimeType: 'image/png',
    buffer: makePng(600, 800, 3),
  });
  await page.getByRole('button', { name: /Build JPG/ }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download JPG' }).click();
  const bytes = readFileSync(await (await downloading).path());
  expect(bytes.length).toBeLessThanOrEqual(50 * 1024);
});

test('QR round trip: generate a UPI QR, then scan it with same-origin ZXing WASM', async ({ page }) => {
  await page.goto('/images/qr/');
  await page.getByRole('button', { name: 'UPI', exact: true }).click();
  await page.getByLabel('UPI ID (VPA)').fill('shop@upi');
  await page.getByLabel('Payee name').fill('Tea Stall');
  await expect(page.getByTestId('qr-payload')).toHaveText('upi://pay?pa=shop%40upi&pn=Tea+Stall&cu=INR');
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PNG' }).click();
  const png = readFileSync(await (await downloading).path());

  const wasmRequests: string[] = [];
  page.on('request', (req) => {
    if (req.url().endsWith('.wasm')) wasmRequests.push(req.url());
  });
  await page.goto('/images/qr-scan/');
  await page.getByTestId('file-input').setInputFiles({ name: 'qr.png', mimeType: 'image/png', buffer: png });
  await expect(page.getByTestId('scan-results')).toContainText('upi://pay?pa=shop%40upi', {
    timeout: 20_000,
  });
  expect(wasmRequests.every((u) => u.includes('/images/wasm/'))).toBe(true);
});

test('EXIF tool: shows smart tags and strips metadata', async ({ page }) => {
  await page.goto('/images/exif/');
  await page.getByTestId('file-input').setInputFiles({
    name: 'photo.png',
    mimeType: 'image/png',
    buffer: makePng(320, 200, 5),
  });
  await expect(page.getByText('#landscape')).toBeVisible();
  await page.getByRole('button', { name: 'Strip all EXIF metadata' }).click();
  await expect(page.getByRole('button', { name: /Download clean/ })).toBeVisible();
});

test('alt text replaces and releases synthetic images and escapes the copied HTML', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return url.hostname === '127.0.0.1' || url.protocol === 'blob:' ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    const original = window.createImageBitmap.bind(window);
    const bitmaps: ImageBitmap[] = [];
    window.imageTestBitmaps = bitmaps;
    window.createImageBitmap = (async (...args: Parameters<typeof createImageBitmap>) => {
      const bitmap = await original(...args);
      bitmaps.push(bitmap);
      return bitmap;
    }) as typeof createImageBitmap;
  });
  await page.goto('/images/alt-text/');
  const input = page.getByTestId('file-input');
  await input.setInputFiles({ name: 'first.png', mimeType: 'image/png', buffer: makePng(40, 30) });
  await expect(page.getByAltText('first.png')).toBeVisible();
  await input.setInputFiles({ name: 'photo" onerror="bad.png', mimeType: 'image/png', buffer: makePng(30, 20) });
  await expect(page.getByAltText('photo" onerror="bad.png')).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.imageTestBitmaps[0]?.width)).toBe(0);
  await page.getByLabel('Alt text', { exact: true }).fill('A "synthetic" image <example>');
  await page.getByRole('button', { name: 'Copy HTML' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    '<img src="photo&quot; onerror=&quot;bad.png" alt="A &quot;synthetic&quot; image &lt;example>">',
  );
  await page.getByRole('link', { name: 'QR generator' }).first().click();
  await expect(page).toHaveURL(/\/images\/qr\/$/);
  await expect.poll(() => page.evaluate(() => window.imageTestBitmaps[1]?.width)).toBe(0);
});

for (const feature of ['alt-text', 'qr-fill'] as const) {
  test(`${feature} does not send synthetic sensitive input to unclassified providers`, async ({ page }) => {
    const external: string[] = [];
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === '127.0.0.1' || url.protocol === 'blob:') return route.continue();
      external.push(url.hostname);
      return route.abort();
    });
    await page.addInitScript(() => {
      localStorage.setItem('oz-ai:consent', JSON.stringify({ granted: true, at: 0, version: 1 }));
      localStorage.setItem('oz-ai:settings', JSON.stringify({
        schema: 3,
        enabled: { 'chrome-ai': false, webllm: false, ollama: false, pollinations: true },
      }));
    });
    if (feature === 'alt-text') {
      await page.goto('/images/alt-text/');
      await page.getByTestId('file-input').setInputFiles({
        name: 'synthetic.png', mimeType: 'image/png', buffer: makePng(40, 30),
      });
      await expect(page.getByAltText('synthetic.png')).toBeVisible();
      await page.getByRole('button', { name: 'Use cloud AI (sends the image)' }).click();
    } else {
      await page.goto('/images/qr/');
      await page.getByLabel('Describe it (optional)').fill('Synthetic Wi-Fi password: example-only');
      await page.getByRole('button', { name: 'Fill with AI' }).click();
    }
    await expect(page.getByRole('alert')).toContainText('All AI providers that meet the privacy level failed');
    expect(external).toEqual([]);
  });
}

test('AI tools never download a model or call AI on load', async ({ page }) => {
  const external: string[] = [];
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    if (url.hostname === '127.0.0.1' || url.protocol === 'blob:') return route.continue();
    external.push(url.hostname);
    return route.abort();
  });
  for (const slug of ['background-remove', 'ocr', 'alt-text', 'generate']) {
    await page.goto(`/images/${slug}/`);
    await page.waitForLoadState('networkidle');
  }
  expect(external).toEqual([]);
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test.describe(`theme at ${viewport.width}px`, () => {
    test.use({ viewport });

    test('defaults to light and preserves explicit light, dark and system choices', async ({ page }) => {
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url());
        return url.hostname === '127.0.0.1' || url.protocol === 'blob:' ? route.continue() : route.abort();
      });
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.goto('/images/');
      const root = page.locator('html');
      await expect(root).not.toHaveClass(/\bdark\b/);
      expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();

      for (const [choice, dark] of [['dark', true], ['light', false], ['system', true]] as const) {
        await page.getByLabel('Theme', { exact: true }).first().click();
        await page.locator(`[data-theme-choice="${choice}"]`).click();
        await expect(page.locator('[data-oriz-theme-status]')).toHaveText('Theme preference saved.');
        expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe(choice);
        await page.reload();
        if (dark) await expect(root).toHaveClass(/\bdark\b/);
        else await expect(root).not.toHaveClass(/\bdark\b/);
      }
      await page.emulateMedia({ colorScheme: 'light' });
      await expect(root).not.toHaveClass(/\bdark\b/);
      expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('system');
    });

    test('blocked theme storage starts light and reports an unsaved choice', async ({ page }) => {
      await page.route('**/*', (route) => {
        const url = new URL(route.request().url());
        return url.hostname === '127.0.0.1' || url.protocol === 'blob:' ? route.continue() : route.abort();
      });
      await page.addInitScript(() => {
        const get = Storage.prototype.getItem;
        const set = Storage.prototype.setItem;
        Storage.prototype.getItem = function (key) {
          if (key === 'theme') throw new DOMException('Blocked', 'SecurityError');
          return get.call(this, key);
        };
        Storage.prototype.setItem = function (key, value) {
          if (key === 'theme') throw new DOMException('Blocked', 'SecurityError');
          return set.call(this, key, value);
        };
      });
      await page.emulateMedia({ colorScheme: 'dark' });
      await page.goto('/images/');
      await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
      await page.getByLabel('Theme', { exact: true }).first().click();
      await page.locator('[data-theme-choice="dark"]').click();
      await expect(page.locator('html')).toHaveClass(/\bdark\b/);
      await expect(page.locator('[data-oriz-theme-status]')).toContainText('could not be saved');
      await page.reload();
      await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
    });
  });
}
