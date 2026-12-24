'use client';
// Browser image operations: decode (HEIC included), draw, resize with pica, encode (AVIF through jSquash),
// compress to a byte target, download and ZIP. Heavy libraries load with dynamic import() only when used.
import {
  type CropRect,
  FORMAT_MIME,
  type OutputFormat,
  qualityToUnit,
  searchQualityForTarget,
} from './image-math';
import { BASE_PATH } from './seo';

export interface LoadedImage {
  readonly file: File;
  readonly bitmap: ImageBitmap;
  readonly width: number;
  readonly height: number;
  readonly name: string;
  readonly type: string;
  readonly size: number;
}

export function isHeicLike(file: File): boolean {
  return /image\/hei[cf]/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
}

/** Decodes a file into an ImageBitmap. EXIF orientation is applied; HEIC goes through heic-to (WASM). */
export async function loadImage(file: File): Promise<LoadedImage> {
  let bitmap: ImageBitmap;
  if (isHeicLike(file)) {
    const { heicTo } = await import('heic-to');
    bitmap = await heicTo({ blob: file, type: 'bitmap' });
  } else {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  }
  return {
    file,
    bitmap,
    width: bitmap.width,
    height: bitmap.height,
    name: file.name,
    type: isHeicLike(file) ? 'image/heic' : file.type,
    size: file.size,
  };
}

export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d', { willReadFrequently: false });
  if (!ctx) throw new Error('This browser has no 2D canvas.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

/** Draws a source (optionally a crop of it) into a new canvas. `fill` paints a background first. */
export function drawToCanvas(
  source: CanvasImageSource,
  width: number,
  height: number,
  opts: { readonly fill?: string; readonly crop?: CropRect } = {},
): HTMLCanvasElement {
  const canvas = createCanvas(width, height);
  const ctx = context2d(canvas);
  if (opts.fill) {
    ctx.fillStyle = opts.fill;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  const c = opts.crop;
  if (c) ctx.drawImage(source, c.x, c.y, c.width, c.height, 0, 0, canvas.width, canvas.height);
  else ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** JPEG has no alpha: transparent pixels would turn black, so JPEG output is painted on white. */
export function fillFor(fmt: OutputFormat): string | undefined {
  return fmt === 'jpeg' ? '#ffffff' : undefined;
}

/** Rotates (0, 90, 180 or 270 degrees clockwise) and flips a source into a new canvas. */
export function orientCanvas(
  source: CanvasImageSource & { width: number; height: number },
  rotate: 0 | 90 | 180 | 270,
  flipH: boolean,
  flipV: boolean,
): HTMLCanvasElement {
  const swap = rotate === 90 || rotate === 270;
  const w = swap ? source.height : source.width;
  const h = swap ? source.width : source.height;
  const canvas = createCanvas(w, h);
  const ctx = context2d(canvas);
  ctx.translate(w / 2, h / 2);
  ctx.rotate((rotate * Math.PI) / 180);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

let avifReady: Promise<unknown> | null = null;

async function encodeAvif(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const native = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/avif', qualityToUnit(quality)),
  );
  if (native && native.type === 'image/avif') return native;
  const mod = await import('@jsquash/avif/encode');
  const init = mod.init as unknown as (opts: Record<string, unknown>) => Promise<unknown>;
  avifReady ??= init({ locateFile: (path: string) => `${BASE_PATH}/wasm/${path}` });
  await avifReady;
  const data = context2d(canvas).getImageData(0, 0, canvas.width, canvas.height);
  const encode = mod.default as unknown as (
    d: ImageData,
    o?: Record<string, unknown>,
  ) => Promise<ArrayBuffer>;
  const buffer = await encode(data, { quality: Math.round(Math.min(100, Math.max(0, quality))) });
  return new Blob([buffer], { type: 'image/avif' });
}

/** Encodes a canvas. Quality is 1 to 100 and is ignored for PNG. */
export async function canvasToBlob(
  canvas: HTMLCanvasElement,
  fmt: OutputFormat,
  quality: number,
): Promise<Blob> {
  if (fmt === 'avif') return encodeAvif(canvas, quality);
  const mime = FORMAT_MIME[fmt];
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mime, fmt === 'png' ? undefined : qualityToUnit(quality)),
  );
  if (!blob) throw new Error(`Could not encode ${fmt.toUpperCase()}.`);
  if (blob.type !== mime) {
    throw new Error(`This browser cannot save ${fmt.toUpperCase()}. Pick JPEG or PNG instead.`);
  }
  return blob;
}

/** High-quality Lanczos resize with pica in a Web Worker. Falls back to the canvas resampler. */
export async function resizeCanvas(
  source: ImageBitmap | HTMLCanvasElement,
  width: number,
  height: number,
  fmt: OutputFormat,
): Promise<HTMLCanvasElement> {
  const fill = fillFor(fmt);
  try {
    const picaFactory = (await import('pica')).default;
    const pica = picaFactory({ features: ['js', 'wasm', 'ww'] });
    const target = createCanvas(width, height);
    await pica.resize(source, target, { filter: 'lanczos3' });
    return fill ? drawToCanvas(target, target.width, target.height, { fill }) : target;
  } catch {
    return drawToCanvas(source, width, height, fill ? { fill } : {});
  }
}

export interface EncodedResult {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
  readonly quality: number;
  readonly hitTarget: boolean;
}

/**
 * Highest-quality encode that fits under `targetBytes`. Searches quality first; when even low quality is too
 * big, scales the image down in steps and searches again.
 */
export async function compressToTarget(
  img: LoadedImage,
  fmt: OutputFormat,
  targetBytes: number,
): Promise<EncodedResult> {
  const scales = [1, 0.85, 0.7, 0.55, 0.4, 0.3, 0.2, 0.12];
  let last: EncodedResult | null = null;
  for (const scale of scales) {
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas =
      scale === 1
        ? drawToCanvas(img.bitmap, width, height, fillFor(fmt) ? { fill: '#ffffff' } : {})
        : await resizeCanvas(img.bitmap, width, height, fmt);
    if (fmt === 'png') {
      const blob = await canvasToBlob(canvas, 'png', 100);
      last = { blob, width, height, quality: 100, hitTarget: blob.size <= targetBytes };
      if (last.hitTarget) return last;
      continue;
    }
    const found = await searchQualityForTarget<Blob>({
      targetBytes,
      minQ: 5,
      maxQ: 92,
      maxIterations: fmt === 'avif' ? 5 : 8,
      encode: async (q) => {
        const blob = await canvasToBlob(canvas, fmt, q);
        return { value: blob, size: blob.size };
      },
    });
    last = { blob: found.value, width, height, quality: found.quality, hitTarget: found.hitTarget };
    if (found.hitTarget) return last;
  }
  if (!last) throw new Error('Nothing to compress.');
  return last;
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function uniqueNames(names: readonly string[]): string[] {
  const taken = new Set(names);
  const seen = new Map<string, number>();
  return names.map((name) => {
    const count = seen.get(name) ?? 0;
    if (count === 0) {
      seen.set(name, 1);
      return name;
    }
    const dot = name.lastIndexOf('.');
    let suffix = count + 1;
    let candidate: string;
    do {
      candidate = dot > 0 ? `${name.slice(0, dot)}-${suffix}${name.slice(dot)}` : `${name}-${suffix}`;
      suffix += 1;
    } while (taken.has(candidate));
    seen.set(name, suffix - 1);
    taken.add(candidate);
    return candidate;
  });
}

/** Stores files in a ZIP (no recompression: images are already compressed). */
export async function zipFiles(
  entries: readonly { readonly name: string; readonly blob: Blob }[],
): Promise<Blob> {
  const { zipSync } = await import('fflate');
  const names = uniqueNames(entries.map((e) => e.name));
  const files: Record<string, Uint8Array> = {};
  for (const [index, entry] of entries.entries()) {
    files[names[index] ?? entry.name] = new Uint8Array(await entry.blob.arrayBuffer());
  }
  return new Blob([zipSync(files, { level: 0 }) as BlobPart], { type: 'application/zip' });
}

export async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file.'));
    reader.readAsDataURL(blob);
  });
}

/** A small JPEG data URL (longest side <= max) for AI vision and previews. */
export async function previewDataUrl(img: LoadedImage, max = 768): Promise<string> {
  const scale = Math.min(1, max / Math.max(img.width, img.height));
  const canvas = drawToCanvas(img.bitmap, img.width * scale, img.height * scale, { fill: '#ffffff' });
  return canvas.toDataURL('image/jpeg', 0.8);
}
