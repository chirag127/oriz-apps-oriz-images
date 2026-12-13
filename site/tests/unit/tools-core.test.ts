import { describe, expect, it } from 'vitest';
import { PRINT_SHEET, photoSizeOnSheet, printSheetLayout, zoomCrop } from '@/lib/photo-frame';
import { cleanPrompt, imageErrorMessage, MAX_PROMPT_CHARS, pollinationsImageUrl } from '@/lib/pollinations';
import { getPhotoPreset, PHOTO_PRESETS } from '@/lib/presets';
import { getImageTool, getRelatedImageTools, IMAGE_GROUPS, IMAGE_TOOLS, toolHref } from '@/lib/registry';
import { buildSmartTags, extractDominantColors, hexContrastRatio, nameRgbColor } from '@/lib/smart-tags';

describe('photo framing', () => {
  it('zoom 1 equals the cover crop and zoom shrinks it', () => {
    const base = zoomCrop(1000, 1000, 200, 230);
    expect(base.height).toBe(1000);
    const zoomed = zoomCrop(1000, 1000, 200, 230, 2);
    expect(zoomed.height).toBe(500);
    expect(zoomed.x).toBeGreaterThan(0);
  });
  it('keeps physical size on a 300 DPI sheet', () => {
    expect(photoSizeOnSheet(200, 230, 200)).toEqual({ w: 300, h: 345 });
    expect(photoSizeOnSheet(600, 600, 300)).toEqual({ w: 600, h: 600 });
  });
  it('lays out copies on a 4x6 sheet', () => {
    const layout = printSheetLayout(600, 600);
    expect(layout.cols).toBe(2);
    expect(layout.rows).toBe(1);
    for (const c of layout.cells) {
      expect(c.x + 600).toBeLessThanOrEqual(PRINT_SHEET.width);
      expect(c.y + 600).toBeLessThanOrEqual(PRINT_SHEET.height);
    }
    expect(printSheetLayout(5000, 5000).cells).toHaveLength(0);
  });
});

describe('presets', () => {
  it('has the official IBPS and DS-160 numbers', () => {
    expect(getPhotoPreset('ibps-photo')).toMatchObject({ widthPx: 200, heightPx: 230, minKb: 20, maxKb: 50 });
    expect(getPhotoPreset('ibps-sign')).toMatchObject({ widthPx: 140, heightPx: 60, maxKb: 20 });
    expect(getPhotoPreset('us-ds160')).toMatchObject({ widthPx: 600, heightPx: 600, maxKb: 240 });
  });
  it('has unique ids and falls back to the first preset', () => {
    expect(new Set(PHOTO_PRESETS.map((p) => p.id)).size).toBe(PHOTO_PRESETS.length);
    expect(getPhotoPreset('nope').id).toBe(PHOTO_PRESETS[0]?.id);
  });
});

describe('pollinations', () => {
  it('builds a safe URL', () => {
    const url = new URL(
      pollinationsImageUrl({ prompt: '  a red  apple ', width: 768, height: 768, seed: 7 }),
    );
    expect(url.hostname).toBe('image.pollinations.ai');
    expect(decodeURIComponent(url.pathname)).toBe('/prompt/a red apple');
    expect(url.searchParams.get('safe')).toBe('true');
    expect(url.searchParams.get('seed')).toBe('7');
  });
  it('rejects empty prompts and caps length', () => {
    expect(() => pollinationsImageUrl({ prompt: ' ', width: 1, height: 1, seed: 1 })).toThrow();
    expect(cleanPrompt('x'.repeat(2000))).toHaveLength(MAX_PROMPT_CHARS);
  });
  it('explains rate limits', () => {
    expect(imageErrorMessage(402)).toMatch(/busy/);
    expect(imageErrorMessage(503)).toMatch(/error/);
  });
});

describe('smart tags', () => {
  it('names colors', () => {
    expect(nameRgbColor(0, 0, 0)).toBe('black');
    expect(nameRgbColor(255, 255, 255)).toBe('white');
    expect(nameRgbColor(220, 30, 30)).toBe('red');
    expect(nameRgbColor(30, 90, 220)).toBe('blue');
    expect(nameRgbColor(40, 170, 60)).toBe('green');
  });
  it('extracts dominant colors and skips transparent pixels', () => {
    const px = new Uint8ClampedArray([
      255, 0, 0, 255, 255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255, 0, 255, 0, 0,
    ]);
    const colors = extractDominantColors(px, 3);
    expect(colors[0]?.name).toBe('red');
    expect(colors[0]?.share).toBe(75);
    expect(extractDominantColors(new Uint8ClampedArray([0, 0, 0, 0]))).toEqual([]);
  });
  it('builds tags and a filename', () => {
    const r = buildSmartTags({
      width: 4000,
      height: 3000,
      dateTaken: '2026-03-14T10:00:00Z',
      camera: 'Google Pixel 9',
      colors: [{ hex: '#2255dd', name: 'blue', share: 60 }],
    });
    expect(r.orientation).toBe('landscape');
    expect(r.megapixels).toBe('12.0MP');
    expect(r.tags).toEqual(
      expect.arrayContaining(['landscape', '4k', '2026', '2026-03', 'google-pixel-9', 'blue']),
    );
    expect(r.filename).toBe('2026-03-14-blue-landscape-4000x3000');
  });
  it('computes WCAG contrast', () => {
    expect(hexContrastRatio('#000000', '#ffffff')).toBe(21);
    expect(hexContrastRatio('#777777', '#888888')).toBeLessThan(2);
  });
});

describe('registry', () => {
  it('has 12 tools with unique slugs in known groups', () => {
    expect(IMAGE_TOOLS).toHaveLength(12);
    expect(new Set(IMAGE_TOOLS.map((t) => t.slug)).size).toBe(12);
    const groups = new Set(IMAGE_GROUPS.map((g) => g.id));
    for (const t of IMAGE_TOOLS) {
      expect(groups.has(t.group)).toBe(true);
      expect(t.steps.length).toBeGreaterThan(0);
      expect(t.faqs.length).toBeGreaterThan(0);
      expect(getRelatedImageTools(t.slug).length).toBeGreaterThan(0);
    }
  });
  it('marks AI output tools as ad-free', () => {
    expect(getImageTool('alt-text').noAds).toBe(true);
    expect(getImageTool('generate').noAds).toBe(true);
    expect(getImageTool('compress').noAds).toBeUndefined();
  });
  it('builds trailing-slash hrefs', () => {
    expect(toolHref('qr-scan')).toBe('/qr-scan/');
  });
});
