// Pure image-math helpers — no DOM, fully unit-tested.
// Migrated and extended from chirag127/oriz-img.

export type OutputFormat = 'jpeg' | 'png' | 'webp' | 'avif';

export const FORMAT_MIME: Record<OutputFormat, string> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
};

export const FORMAT_EXT: Record<OutputFormat, string> = {
  jpeg: 'jpg',
  png: 'png',
  webp: 'webp',
  avif: 'avif',
};

export interface Dimensions {
  readonly width: number;
  readonly height: number;
}

export interface CropRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Fit (w, h) inside (maxW, maxH) preserving aspect ratio. Never upscales unless upscale=true. */
export function fitDimensions(w: number, h: number, maxW: number, maxH: number, upscale = false): Dimensions {
  if (w <= 0 || h <= 0 || maxW <= 0 || maxH <= 0) return { width: 0, height: 0 };
  let scale = Math.min(maxW / w, maxH / h);
  if (!upscale) scale = Math.min(scale, 1);
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
  };
}

/** Scale (w, h) by a percentage (100 = unchanged). */
export function scaleByPercent(w: number, h: number, percent: number): Dimensions {
  if (w <= 0 || h <= 0) return { width: 0, height: 0 };
  const p = Math.max(1, Math.min(500, percent)) / 100;
  return {
    width: Math.max(1, Math.round(w * p)),
    height: Math.max(1, Math.round(h * p)),
  };
}

/** Compute centered cover crop rect inside (imgW, imgH) that matches target aspect (targetW / targetH). */
export function centerCoverCrop(
  imgW: number,
  imgH: number,
  targetW: number,
  targetH: number,
  offsetX = 0,
  offsetY = 0,
): CropRect {
  if (imgW <= 0 || imgH <= 0 || targetW <= 0 || targetH <= 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  const srcRatio = imgW / imgH;
  const dstRatio = targetW / targetH;
  let cropW = imgW;
  let cropH = imgH;
  if (srcRatio > dstRatio) {
    cropW = Math.round(imgH * dstRatio);
  } else {
    cropH = Math.round(imgW / dstRatio);
  }
  const maxShiftX = Math.max(0, imgW - cropW);
  const maxShiftY = Math.max(0, imgH - cropH);
  const x = Math.round(maxShiftX * (0.5 + Math.max(-0.5, Math.min(0.5, offsetX))));
  const y = Math.round(maxShiftY * (0.5 + Math.max(-0.5, Math.min(0.5, offsetY))));
  return clampCrop(x, y, cropW, cropH, imgW, imgH);
}

/** Clamp a crop rect to lie fully inside the source image bounds. */
export function clampCrop(x: number, y: number, w: number, h: number, imgW: number, imgH: number): CropRect {
  if (imgW <= 0 || imgH <= 0) return { x: 0, y: 0, width: 0, height: 0 };
  const cx = Math.min(Math.max(0, Math.round(x)), Math.max(0, imgW - 1));
  const cy = Math.min(Math.max(0, Math.round(y)), Math.max(0, imgH - 1));
  const cw = Math.min(Math.max(1, Math.round(w)), imgW - cx);
  const ch = Math.min(Math.max(1, Math.round(h)), imgH - cy);
  return { x: cx, y: cy, width: cw, height: ch };
}

/** Replace a filename extension with the target format extension, tagging the operation. */
export function renameForOp(name: string, fmt: OutputFormat, op: string): string {
  const dot = name.lastIndexOf('.');
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  const cleanBase = base || 'image';
  return `${cleanBase}-${op}.${FORMAT_EXT[fmt]}`;
}

/** Quality slider (1-100) to canvas unit (0.01-1). */
export function qualityToUnit(q: number): number {
  return Math.min(100, Math.max(1, q)) / 100;
}

/** Guess an output format from a MIME type. */
export function guessFormatFromMime(mime: string): OutputFormat {
  const lower = mime.toLowerCase();
  if (lower.includes('png')) return 'png';
  if (lower.includes('webp')) return 'webp';
  if (lower.includes('avif')) return 'avif';
  return 'jpeg';
}

/** Convert physical centimetres at a given DPI to rounded pixels. */
export function cmToPx(cm: number, dpi: number): number {
  if (cm <= 0 || dpi <= 0) return 0;
  return Math.max(1, Math.round((cm / 2.54) * dpi));
}

/** Convert physical millimetres at a given DPI to rounded pixels. */
export function mmToPx(mm: number, dpi: number): number {
  return cmToPx(mm / 10, dpi);
}

/** Format byte size into a compact human label. */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/** Compute percentage saved (positive = smaller, negative = larger). */
export function savingsPercent(originalBytes: number, resultBytes: number): number {
  if (originalBytes <= 0) return 0;
  return Math.round(((originalBytes - resultBytes) / originalBytes) * 100);
}

export interface BinarySearchResult<T> {
  readonly value: T;
  readonly quality: number;
  readonly size: number;
  readonly hitTarget: boolean;
  readonly iterations: number;
}

/**
 * Pure binary search over quality [minQ, maxQ] to get the highest quality blob
 * whose byte size is <= targetBytes. Used by target-KB compression and exam photo sizer.
 */
export async function searchQualityForTarget<T>(params: {
  readonly targetBytes: number;
  readonly minQ?: number;
  readonly maxQ?: number;
  readonly maxIterations?: number;
  readonly encode: (quality: number) => Promise<{ readonly value: T; readonly size: number }>;
}): Promise<BinarySearchResult<T>> {
  const targetBytes = Math.max(1024, Math.round(params.targetBytes));
  let low = params.minQ ?? 5;
  let high = params.maxQ ?? 96;
  const maxIter = params.maxIterations ?? 8;

  // Try highest quality first; if it already fits, return immediately.
  const first = await params.encode(high);
  if (first.size <= targetBytes) {
    return { value: first.value, quality: high, size: first.size, hitTarget: true, iterations: 1 };
  }

  let bestFit: { value: T; quality: number; size: number } | null = null;
  let smallest: { value: T; quality: number; size: number } = {
    value: first.value,
    quality: high,
    size: first.size,
  };
  let iterations = 1;

  while (low <= high && iterations < maxIter) {
    const mid = Math.floor((low + high) / 2);
    const res = await params.encode(mid);
    iterations += 1;
    if (res.size < smallest.size) {
      smallest = { value: res.value, quality: mid, size: res.size };
    }
    if (res.size <= targetBytes) {
      bestFit = { value: res.value, quality: mid, size: res.size };
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  if (bestFit) {
    return { ...bestFit, hitTarget: true, iterations };
  }
  return { ...smallest, hitTarget: false, iterations };
}
