// Deterministic smart tags, dominant color extraction (via culori OKLCH) and clean filename builder.
// No LLM needed (round 21 decision): combines EXIF date, camera model, pixel resolution and OKLCH colors.
import { converter, formatHex, wcagContrast } from 'culori';

const toOklch = converter('oklch');

export interface ColorSwatch {
  readonly hex: string;
  readonly name: string;
  readonly share: number;
}

export interface SmartTagInput {
  readonly width: number;
  readonly height: number;
  readonly dateTaken?: Date | string | null;
  readonly camera?: string | null;
  readonly colors: readonly ColorSwatch[];
  readonly originalName?: string;
}

export interface SmartTagResult {
  readonly tags: readonly string[];
  readonly filename: string;
  readonly orientation: 'landscape' | 'portrait' | 'square';
  readonly megapixels: string;
}

/** Map an RGB triplet (0-255) to a plain English color name using OKLCH lightness, chroma and hue. */
export function nameRgbColor(r: number, g: number, b: number): string {
  const oklch = toOklch({ mode: 'rgb', r: r / 255, g: g / 255, b: b / 255 });
  const l = oklch?.l ?? 0.5;
  const c = oklch?.c ?? 0;
  const h = oklch?.h ?? 0;

  if (c < 0.03) {
    if (l < 0.22) return 'black';
    if (l > 0.88) return 'white';
    return l < 0.55 ? 'dark-gray' : 'gray';
  }
  // OKLCH hue anchors: red about 29, orange 70, yellow 110, green 142, cyan 195, blue 264, magenta 328.
  if (h >= 345 || h < 40) return 'red';
  if (h < 80) return l < 0.55 ? 'brown' : 'orange';
  if (h < 125) return 'yellow';
  if (h < 175) return 'green';
  if (h < 230) return 'teal';
  if (h < 285) return 'blue';
  if (h < 320) return 'purple';
  return 'pink';
}

/** Extract top dominant swatches from RGBA pixel data by coarse 5-bit RGB quantization. */
export function extractDominantColors(rgba: Uint8ClampedArray, maxColors = 4): ColorSwatch[] {
  const buckets = new Map<number, { count: number; r: number; g: number; b: number }>();
  let total = 0;

  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3] ?? 255;
    if (a < 128) continue;
    const r = rgba[i] ?? 0;
    const g = rgba[i + 1] ?? 0;
    const b = rgba[i + 2] ?? 0;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.r += r;
      existing.g += g;
      existing.b += b;
    } else {
      buckets.set(key, { count: 1, r, g, b });
    }
    total += 1;
  }

  if (total === 0) return [];

  const sorted = [...buckets.values()].sort((a, b) => b.count - a.count);
  const picked: ColorSwatch[] = [];
  const usedNames = new Set<string>();

  for (const bucket of sorted) {
    if (picked.length >= maxColors) break;
    const r = Math.round(bucket.r / bucket.count);
    const g = Math.round(bucket.g / bucket.count);
    const b = Math.round(bucket.b / bucket.count);
    const name = nameRgbColor(r, g, b);
    if (usedNames.has(name) && sorted.length > maxColors) continue;
    usedNames.add(name);
    const hex = formatHex({ mode: 'rgb', r: r / 255, g: g / 255, b: b / 255 }) ?? '#000000';
    picked.push({ hex, name, share: Math.round((bucket.count / total) * 100) });
  }

  return picked;
}

/** WCAG contrast ratio between two CSS hex colors (used in QR contrast warning). */
export function hexContrastRatio(fgHex: string, bgHex: string): number {
  const ratio = wcagContrast(fgHex, bgHex);
  return Number.isFinite(ratio) ? Math.round(ratio * 100) / 100 : 1;
}

function formatDateSlug(dateInput?: Date | string | null): string | null {
  if (!dateInput) return null;
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function slugPart(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Build deterministic tags and a clean descriptive filename from image properties. */
export function buildSmartTags(input: SmartTagInput): SmartTagResult {
  const orientation: 'landscape' | 'portrait' | 'square' =
    input.width === input.height ? 'square' : input.width > input.height ? 'landscape' : 'portrait';
  const mp = (input.width * input.height) / 1_000_000;
  const megapixels = mp >= 1 ? `${mp.toFixed(1)}MP` : `${Math.round(mp * 1000)}K px`;

  const tags = new Set<string>();
  tags.add(orientation);
  if (Math.max(input.width, input.height) >= 3840) tags.add('4k');
  else if (Math.max(input.width, input.height) >= 1920) tags.add('hd');
  else if (Math.max(input.width, input.height) <= 512) tags.add('thumbnail');

  const dateSlug = formatDateSlug(input.dateTaken);
  if (dateSlug) {
    tags.add(dateSlug.slice(0, 4));
    tags.add(dateSlug.slice(0, 7));
  }
  if (input.camera) {
    const cam = slugPart(input.camera);
    if (cam) tags.add(cam);
  }
  for (const c of input.colors.slice(0, 3)) {
    tags.add(c.name);
  }

  const parts: string[] = [];
  if (dateSlug) parts.push(dateSlug);
  const topColor = input.colors[0]?.name;
  if (topColor) parts.push(topColor);
  parts.push(orientation);
  parts.push(`${input.width}x${input.height}`);

  return {
    tags: [...tags],
    filename: parts.join('-'),
    orientation,
    megapixels,
  };
}
