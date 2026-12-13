'use client';

import { CheckIcon, CopyIcon, DownloadIcon, MapPinIcon, ShieldCheckIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErrorText } from '@/components/tool/controls';
import { FileDrop } from '@/components/tool/FileDrop';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  canvasToBlob,
  context2d,
  downloadBlob,
  drawToCanvas,
  fillFor,
  type LoadedImage,
  loadImage,
} from '@/lib/browser-image';
import { formatFileSize, guessFormatFromMime, renameForOp } from '@/lib/image-math';
import {
  buildSmartTags,
  type ColorSwatch,
  extractDominantColors,
  type SmartTagResult,
} from '@/lib/smart-tags';

interface ExifRow {
  readonly key: string;
  readonly value: string;
}

function formatExifValue(val: unknown): string {
  if (val instanceof Date) return val.toISOString();
  if (Array.isArray(val)) return val.slice(0, 8).join(', ');
  if (typeof val === 'object' && val !== null) return JSON.stringify(val);
  return String(val);
}

export function ExifTool() {
  const [img, setImg] = useState<LoadedImage | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [rows, setRows] = useState<ExifRow[]>([]);
  const [gps, setGps] = useState<{ lat: number; lon: number } | null>(null);
  const [colors, setColors] = useState<ColorSwatch[]>([]);
  const [smart, setSmart] = useState<SmartTagResult | null>(null);
  const [cleanBlob, setCleanBlob] = useState<Blob | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    return () => {
      img?.bitmap.close();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [img, previewUrl]);

  const onFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setErr('');
    setCleanBlob(null);
    setBusy(true);
    try {
      const loaded = await loadImage(file);
      img?.bitmap.close();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setImg(loaded);
      setPreviewUrl(URL.createObjectURL(file));

      // Extract dominant OKLCH colors from a tiny 96px thumbnail canvas.
      const scale = Math.min(1, 96 / Math.max(loaded.width, loaded.height));
      const thumb = drawToCanvas(
        loaded.bitmap,
        Math.max(1, loaded.width * scale),
        Math.max(1, loaded.height * scale),
      );
      const rgba = context2d(thumb).getImageData(0, 0, thumb.width, thumb.height).data;
      const dominant = extractDominantColors(rgba, 5);
      setColors(dominant);

      let exifMap: Record<string, unknown> = {};
      try {
        const exifr = await import('exifr');
        const parsed = await exifr.parse(file, { tiff: true, exif: true, gps: true, iptc: true, xmp: true });
        if (parsed && typeof parsed === 'object') {
          exifMap = parsed as Record<string, unknown>;
        }
      } catch {
        exifMap = {};
      }

      const lat = typeof exifMap.latitude === 'number' ? exifMap.latitude : null;
      const lon = typeof exifMap.longitude === 'number' ? exifMap.longitude : null;
      setGps(lat !== null && lon !== null ? { lat, lon } : null);

      const list: ExifRow[] = Object.entries(exifMap)
        .filter(([, v]) => v !== undefined && v !== null && !(v instanceof Uint8Array))
        .slice(0, 40)
        .map(([k, v]) => ({ key: k, value: formatExifValue(v) }));
      setRows(list);

      const dateTaken =
        (exifMap.DateTimeOriginal as Date | string | undefined) ??
        (exifMap.CreateDate as Date | string | undefined) ??
        new Date(file.lastModified);
      const camera =
        [exifMap.Make, exifMap.Model]
          .filter((x) => typeof x === 'string')
          .join(' ')
          .trim() || null;

      setSmart(
        buildSmartTags({
          width: loaded.width,
          height: loaded.height,
          dateTaken,
          camera,
          colors: dominant,
          originalName: loaded.name,
        }),
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not inspect image.');
    } finally {
      setBusy(false);
    }
  };

  const stripExif = async () => {
    if (!img) return;
    setBusy(true);
    setErr('');
    try {
      const fmt = guessFormatFromMime(img.type);
      const safeFmt = fmt === 'avif' ? 'jpeg' : fmt;
      const fill = fillFor(safeFmt);
      const canvas = drawToCanvas(img.bitmap, img.width, img.height, fill ? { fill } : {});
      const blob = await canvasToBlob(canvas, safeFmt, 95);
      setCleanBlob(blob);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not strip metadata.');
    } finally {
      setBusy(false);
    }
  };

  const copyName = async () => {
    if (!smart || !img) return;
    const fmt = guessFormatFromMime(img.type);
    const full = `${smart.filename}.${fmt === 'jpeg' ? 'jpg' : fmt}`;
    await navigator.clipboard?.writeText(full);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <FileDrop
        compact={Boolean(img)}
        onFiles={(files) => void onFile(files)}
        label={img ? 'Inspect another photo' : 'Drop a photo to inspect or strip EXIF metadata'}
      />
      <ErrorText>{err}</ErrorText>

      {img && (
        <div className="space-y-6">
          {gps && (
            <Alert variant="destructive">
              <MapPinIcon className="size-4" aria-hidden="true" />
              <AlertTitle>GPS coordinates found in this photo</AlertTitle>
              <AlertDescription>
                Embedded location: {gps.lat.toFixed(5)}, {gps.lon.toFixed(5)}. Strip EXIF before sharing
                publicly.
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
            <div className="space-y-3">
              {/* biome-ignore lint/performance/noImgElement: blob URL preview in static export */}
              <img
                src={previewUrl}
                alt={img.name}
                className="mx-auto max-h-72 rounded-md border object-contain"
              />
              <p className="text-xs text-muted-foreground">
                {img.name} · {img.width}×{img.height}px · {formatFileSize(img.size)}
              </p>

              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={() => void stripExif()} disabled={busy}>
                  <ShieldCheckIcon className="size-4" aria-hidden="true" />
                  {busy ? 'Working...' : 'Strip all EXIF metadata'}
                </Button>
                {cleanBlob && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      const fmt = guessFormatFromMime(img.type);
                      downloadBlob(cleanBlob, renameForOp(img.name, fmt === 'avif' ? 'jpeg' : fmt, 'clean'));
                    }}
                  >
                    <DownloadIcon className="size-4" aria-hidden="true" />
                    Download clean ({formatFileSize(cleanBlob.size)})
                  </Button>
                )}
              </div>
            </div>

            <div className="space-y-4">
              {smart && (
                <div className="space-y-3 rounded-lg border p-4">
                  <h2 className="text-base font-semibold">Smart tags & filename (local, no AI)</h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="rounded bg-muted px-2 py-1 font-mono text-xs">{smart.filename}</code>
                    <Button type="button" size="xs" variant="outline" onClick={() => void copyName()}>
                      {copied ? (
                        <CheckIcon className="size-3.5" aria-hidden="true" />
                      ) : (
                        <CopyIcon className="size-3.5" aria-hidden="true" />
                      )}
                      {copied ? 'Copied' : 'Copy filename'}
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {smart.tags.map((tag) => (
                      <Badge key={tag} variant="secondary">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                  {colors.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {colors.map((c) => (
                        <span
                          key={c.hex}
                          className="inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs"
                        >
                          <span
                            className="size-3.5 rounded-xs border"
                            style={{ backgroundColor: c.hex }}
                            aria-hidden="true"
                          />
                          <span className="font-mono">{c.hex}</span>
                          <span className="text-muted-foreground">
                            {c.name} ({c.share}%)
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="rounded-lg border p-4">
                <h2 className="text-base font-semibold">EXIF metadata ({rows.length} tags)</h2>
                {rows.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No EXIF, GPS, IPTC or XMP metadata tags were found in this file.
                  </p>
                ) : (
                  <dl className="mt-3 max-h-64 divide-y overflow-y-auto text-xs">
                    {rows.map((row) => (
                      <div key={row.key} className="grid grid-cols-[9rem_1fr] gap-2 py-1.5">
                        <dt className="truncate font-medium text-muted-foreground">{row.key}</dt>
                        <dd className="break-all font-mono">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
