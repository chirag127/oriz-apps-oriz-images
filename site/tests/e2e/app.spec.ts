import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import { makePng } from './fixtures';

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

test('AI tools never download a model or call AI on load', async ({ page }) => {
  const external: string[] = [];
  page.on('request', (req) => {
    const url = new URL(req.url());
    if (url.hostname !== '127.0.0.1') external.push(url.hostname);
  });
  for (const slug of ['background-remove', 'ocr', 'alt-text', 'generate']) {
    await page.goto(`/images/${slug}/`);
    await page.waitForLoadState('networkidle');
  }
  expect(external).toEqual([]);
});
