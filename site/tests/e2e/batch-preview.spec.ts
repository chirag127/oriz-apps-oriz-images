import { expect, type Page, test } from '@playwright/test';
import { makePng } from './fixtures';

declare global {
  interface Window {
    batchResources: { urls: Set<string>; bitmaps: ImageBitmap[] };
    batchEncoding: { pending: boolean; release: () => void };
  }
}

async function openTool(page: Page, slug: string) {
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    return url.hostname === '127.0.0.1' || url.protocol === 'blob:' ? route.continue() : route.abort();
  });
  await page.addInitScript(() => {
    const urls = new Set<string>();
    const bitmaps: ImageBitmap[] = [];
    window.batchResources = { urls, bitmaps };
    const create = URL.createObjectURL.bind(URL);
    const revoke = URL.revokeObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      const url = create(blob);
      // Pica owns worker-script URLs; this regression tracks tool-owned image previews.
      if (blob instanceof Blob && blob.type.startsWith('image/')) urls.add(url);
      return url;
    };
    URL.revokeObjectURL = (url) => {
      urls.delete(url);
      revoke(url);
    };
    const decode = window.createImageBitmap.bind(window);
    window.createImageBitmap = (async (...args: Parameters<typeof createImageBitmap>) => {
      const bitmap = await decode(...args);
      if (args[0] instanceof File) bitmaps.push(bitmap);
      return bitmap;
    }) as typeof createImageBitmap;
  });
  await page.goto(`/images/${slug}/`);
}

async function upload(page: Page, names = ['synthetic.png']) {
  await page
    .getByTestId('file-input')
    .setInputFiles(names.map((name) => ({ name, mimeType: 'image/png', buffer: makePng(64, 48) })));
  await expect(page.getByTestId('result-list').locator('li')).toHaveCount(names.length);
}

async function interceptEncoding(page: Page, mode: 'fail' | 'hold', at = 1) {
  await page.evaluate(
    ({ mode, at }) => {
      const encode = HTMLCanvasElement.prototype.toBlob;
      let calls = 0;
      window.batchEncoding = { pending: false, release: () => {} };
      HTMLCanvasElement.prototype.toBlob = function (callback, type, quality) {
        calls += 1;
        if (calls !== at) return encode.call(this, callback, type, quality);
        HTMLCanvasElement.prototype.toBlob = encode;
        if (mode === 'fail') return callback(null);
        encode.call(
          this,
          (blob) => {
            window.batchEncoding.pending = true;
            window.batchEncoding.release = () => {
              window.batchEncoding.pending = false;
              callback(blob);
            };
          },
          type,
          quality,
        );
      };
    },
    { mode, at },
  );
}

async function releaseEncoding(page: Page) {
  await page.evaluate(async () => {
    window.batchEncoding.release();
    const { promise, resolve } = Promise.withResolvers<void>();
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    await promise;
  });
}

for (const [slug, label, button, replacement, expected] of [
  ['background-remove', 'On-device model', /Download model/, 'birefnet-lite', 'Xenova/modnet'],
  ['ocr', 'Text language', /Download language pack/, 'hin', 'eng'],
] as const) {
  test(`${slug} keeps selection stable during a model download`, async ({ page }) => {
    await openTool(page, slug);
    const selector = page.getByLabel(label);
    await page.getByRole('button', { name: button }).click();
    await expect.poll(() => page.evaluate(() => window.imagesModelFixture.started)).toEqual([expected]);
    await expect(selector).toBeDisabled();
    await page.evaluate(() => window.imagesModelFixture.release());
    await expect(selector).toBeEnabled();
    await selector.selectOption(replacement);
    await expect(page.getByRole('button', { name: button })).toBeVisible();
  });
}

for (const [slug, action, encoding] of [
  ['convert', 'Convert to WEBP', 'WEBP'],
  ['resize', 'Resize', 'JPEG'],
] as const) {
  test(`${slug} retains the last usable result when replacement encoding fails`, async ({ page }) => {
    await openTool(page, slug);
    await upload(page);
    await page.getByRole('button', { name: action, exact: true }).click();
    const result = page.getByAltText('synthetic.png, result');
    await expect(result).toBeVisible();
    const url = await result.evaluate((img) => (img as HTMLImageElement).src);
    await interceptEncoding(page, 'fail');
    await page.getByRole('button', { name: action, exact: true }).click();
    await expect(page.getByText(`Could not encode ${encoding}.`, { exact: true })).toBeVisible();
    await expect(result).toHaveAttribute('src', url);
    expect(
      await result.evaluate(async (img) => {
        await (img as HTMLImageElement).decode();
        return fetch((img as HTMLImageElement).src).then(
          (response) => response.ok,
          () => false,
        );
      }),
    ).toBe(true);
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download', exact: true }).click();
    expect(await (await download).failure()).toBeNull();
  });

  for (const cancel of ['clear', 'unmount'] as const) {
    test(`${slug} releases partial and late results after ${cancel}`, async ({ page }, testInfo) => {
      test.skip(
        cancel === 'unmount' && !testInfo.config.configFile?.endsWith('playwright.batch.config.ts'),
        'Unmount uses the scoped component fixture.',
      );
      await openTool(page, slug);
      await upload(page, ['first.png', 'second.png']);
      await interceptEncoding(page, 'hold', 2);
      await page
        .getByRole('button', { name: slug === 'resize' ? 'Resize (2)' : action, exact: true })
        .click();
      await page.waitForFunction(() => window.batchEncoding.pending);
      if (cancel === 'clear') {
        await page.getByRole('button', { name: 'Clear images', exact: true }).click();
      } else {
        await page.evaluate(() => document.dispatchEvent(new Event('unmount-batch-fixture')));
      }
      await releaseEncoding(page);
      await expect(page.getByTestId('result-list')).toHaveCount(0);
      await expect(page.getByRole('progressbar')).toHaveCount(0);
      expect(await page.evaluate(() => [...window.batchResources.urls])).toEqual([]);
      expect(await page.evaluate(() => window.batchResources.bitmaps.map((bitmap) => bitmap.width))).toEqual([
        0, 0,
      ]);
      if (cancel === 'clear') {
        await upload(page, ['fresh.png']);
        await page.getByRole('button', { name: action, exact: true }).click();
        await expect(page.getByRole('button', { name: 'Download', exact: true })).toBeVisible();
      }
    });
  }
}

for (const [slug, action, clear] of [
  ['compress', 'Compress', 'Clear all images'],
  ['convert', 'Convert to WEBP', 'Clear images'],
  ['resize', 'Resize', 'Clear images'],
] as const) {
  test(`${slug} keeps previews usable until cleared`, async ({ page }) => {
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      return url.hostname === '127.0.0.1' || url.protocol === 'blob:' ? route.continue() : route.abort();
    });
    await page.goto(`/images/${slug}/`);
    await page.getByTestId('file-input').setInputFiles({
      name: 'synthetic.png',
      mimeType: 'image/png',
      buffer: makePng(64, 48),
    });
    const previews = page.locator('img[src^="blob:"]');
    for (let run = 0; run < 2; run += 1) {
      await page.getByRole('button', { name: action, exact: true }).click();
      await expect(page.getByRole('button', { name: action, exact: true })).toBeEnabled();
      await expect(page.getByRole('button', { name: 'Download', exact: true })).toBeVisible();
      await expect(previews).toHaveCount(2);
      expect(
        await previews.evaluateAll(async (images) =>
          Promise.all(
            images.map(async (image) => {
              const img = image as HTMLImageElement;
              await img.decode();
              return (await fetch(img.src)).ok && img.naturalWidth > 0;
            }),
          ),
        ),
      ).toEqual([true, true]);
    }
    const urls = await previews.evaluateAll((images) =>
      images.map((image) => (image as HTMLImageElement).src),
    );
    await page.getByRole('button', { name: clear, exact: true }).click();
    await expect(previews).toHaveCount(0);
    expect(
      await page.evaluate(
        async (sources) =>
          Promise.all(
            sources.map((src) =>
              fetch(src).then(
                () => true,
                () => false,
              ),
            ),
          ),
        urls,
      ),
    ).toEqual([false, false]);
  });
}
