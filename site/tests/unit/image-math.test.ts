import { describe, expect, it } from 'vitest';
import {
  centerCoverCrop,
  clampCrop,
  cmToPx,
  fitDimensions,
  formatFileSize,
  guessFormatFromMime,
  mmToPx,
  qualityToUnit,
  renameForOp,
  savingsPercent,
  scaleByPercent,
  searchQualityForTarget,
} from '@/lib/image-math';

describe('fitDimensions', () => {
  it('fits inside the box and keeps the aspect ratio', () => {
    expect(fitDimensions(4000, 3000, 1200, 1200)).toEqual({ width: 1200, height: 900 });
  });
  it('never upscales unless asked', () => {
    expect(fitDimensions(400, 300, 1200, 1200)).toEqual({ width: 400, height: 300 });
    expect(fitDimensions(400, 300, 1200, 1200, true)).toEqual({ width: 1200, height: 900 });
  });
  it('returns zero for bad input', () => {
    expect(fitDimensions(0, 300, 100, 100)).toEqual({ width: 0, height: 0 });
  });
});

describe('scaleByPercent', () => {
  it('scales and clamps', () => {
    expect(scaleByPercent(1000, 500, 50)).toEqual({ width: 500, height: 250 });
    expect(scaleByPercent(10, 10, 0)).toEqual({ width: 1, height: 1 });
  });
});

describe('crop helpers', () => {
  it('clamps a crop inside the image', () => {
    expect(clampCrop(-10, -10, 5000, 5000, 100, 80)).toEqual({ x: 0, y: 0, width: 100, height: 80 });
    expect(clampCrop(90, 70, 50, 50, 100, 80)).toEqual({ x: 90, y: 70, width: 10, height: 10 });
  });
  it('center cover crop matches the target aspect', () => {
    const r = centerCoverCrop(1000, 500, 1, 1);
    expect(r).toEqual({ x: 250, y: 0, width: 500, height: 500 });
    const tall = centerCoverCrop(1000, 500, 1, 2);
    expect(tall.width).toBe(250);
    expect(tall.height).toBe(500);
  });
});

describe('naming and units', () => {
  it('renames for an operation', () => {
    expect(renameForOp('My Photo.HEIC', 'jpeg', '50kb')).toBe('My-Photo-50kb.jpg');
    expect(renameForOp('.hidden', 'png', 'x')).toBe('hidden-x.png');
  });
  it('converts quality, mime, cm and mm', () => {
    expect(qualityToUnit(250)).toBe(1);
    expect(qualityToUnit(0)).toBe(0.01);
    expect(guessFormatFromMime('image/webp')).toBe('webp');
    expect(guessFormatFromMime('image/heic')).toBe('jpeg');
    expect(cmToPx(2.54, 300)).toBe(300);
    expect(cmToPx(3.5, 300)).toBe(413);
    expect(mmToPx(45, 300)).toBe(531);
  });
  it('formats sizes and savings', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(51_200)).toBe('50.0 KB');
    expect(savingsPercent(1000, 250)).toBe(75);
    expect(savingsPercent(0, 10)).toBe(0);
  });
});

describe('searchQualityForTarget', () => {
  // Fake encoder: size grows linearly with quality (1 KB per quality step).
  const encode = async (q: number) => ({ value: q, size: q * 1024 });

  it('returns the highest quality that fits', async () => {
    const r = await searchQualityForTarget({ targetBytes: 50 * 1024, encode, maxIterations: 12 });
    expect(r.hitTarget).toBe(true);
    expect(r.size).toBeLessThanOrEqual(50 * 1024);
    expect(r.quality).toBe(50);
  });
  it('returns the first try when the top quality already fits', async () => {
    const r = await searchQualityForTarget({ targetBytes: 500 * 1024, encode });
    expect(r).toMatchObject({ quality: 96, hitTarget: true, iterations: 1 });
  });
  it('reports a miss with the smallest result when nothing fits', async () => {
    const r = await searchQualityForTarget({
      targetBytes: 1024,
      minQ: 10,
      encode: async (q) => ({ value: q, size: 100_000 + q }),
    });
    expect(r.hitTarget).toBe(false);
    expect(r.size).toBeGreaterThan(1024);
  });
});
