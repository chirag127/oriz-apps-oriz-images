'use client';

import { DownloadIcon, PackageIcon, Trash2Icon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BeforeAfter } from '@/components/tool/BeforeAfter';
import { ErrorText, FormatField, NumberField, RangeField, StatusText } from '@/components/tool/controls';
import { FileDrop } from '@/components/tool/FileDrop';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  canvasToBlob,
  downloadBlob,
  type LoadedImage,
  loadImage,
  resizeCanvas,
  zipFiles,
} from '@/lib/browser-image';
import {
  fitDimensions,
  formatFileSize,
  type OutputFormat,
  renameForOp,
  scaleByPercent,
} from '@/lib/image-math';

type ResizeMode = 'fit' | 'percent' | 'exact';

interface ResizeItem {
  readonly id: string;
  readonly loaded: LoadedImage;
  readonly beforeUrl: string;
  readonly outBlob?: Blob;
  readonly afterUrl?: string;
  readonly outWidth?: number;
  readonly outHeight?: number;
}

export function ResizeTool() {
  const [items, setItems] = useState<ResizeItem[]>([]);
  const [mode, setMode] = useState<ResizeMode>('fit');
  const [maxW, setMaxW] = useState(1200);
  const [maxH, setMaxH] = useState(1200);
  const [percent, setPercent] = useState(50);
  const [upscale, setUpscale] = useState(false);
  const [fmt, setFmt] = useState<OutputFormat>('jpeg');
  const [quality, setQuality] = useState(85);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [err, setErr] = useState('');

  const itemsRef = useRef(items);
  const generation = useRef(0);
  useEffect(() => {
    return () => {
      generation.current += 1;
      for (const item of itemsRef.current) {
        item.loaded.bitmap.close();
        URL.revokeObjectURL(item.beforeUrl);
        if (item.afterUrl) URL.revokeObjectURL(item.afterUrl);
      }
      itemsRef.current = [];
    };
  }, []);

  const addFiles = useCallback(async (files: File[]) => {
    const started = generation.current;
    setErr('');
    for (const file of files) {
      let loaded: LoadedImage | undefined;
      try {
        loaded = await loadImage(file);
        if (started !== generation.current) {
          loaded.bitmap.close();
          return;
        }
        itemsRef.current = [
          ...itemsRef.current,
          {
            id: `${file.name}-${crypto.randomUUID()}`,
            loaded,
            beforeUrl: URL.createObjectURL(file),
          },
        ];
        setItems(itemsRef.current);
      } catch (e) {
        loaded?.bitmap.close();
        if (started !== generation.current) return;
        setErr(`Could not open ${file.name}: ${e instanceof Error ? e.message : 'invalid image'}`);
      }
    }
  }, []);

  const clearAll = () => {
    generation.current += 1;
    for (const item of itemsRef.current) {
      item.loaded.bitmap.close();
      URL.revokeObjectURL(item.beforeUrl);
      if (item.afterUrl) URL.revokeObjectURL(item.afterUrl);
    }
    itemsRef.current = [];
    setItems([]);
    setBusy(false);
    setProgress(0);
    setErr('');
  };

  const runResize = async () => {
    const batch = itemsRef.current;
    if (batch.length === 0) return;
    const started = generation.current;
    setBusy(true);
    setErr('');
    setProgress(0);

    for (const [i, item] of batch.entries()) {
      try {
        const dims =
          mode === 'percent'
            ? scaleByPercent(item.loaded.width, item.loaded.height, percent)
            : mode === 'exact'
              ? { width: Math.max(1, Math.round(maxW)), height: Math.max(1, Math.round(maxH)) }
              : fitDimensions(item.loaded.width, item.loaded.height, maxW, maxH, upscale);
        const canvas = await resizeCanvas(item.loaded.bitmap, dims.width, dims.height, fmt);
        if (started !== generation.current) return;
        const blob = await canvasToBlob(canvas, fmt, quality);
        if (started !== generation.current) return;
        const updated: ResizeItem = {
          ...item,
          outBlob: blob,
          afterUrl: URL.createObjectURL(blob),
          outWidth: dims.width,
          outHeight: dims.height,
        };
        if (item.afterUrl) URL.revokeObjectURL(item.afterUrl);
        itemsRef.current = itemsRef.current.map((current) => (current.id === item.id ? updated : current));
        setItems(itemsRef.current);
      } catch (e) {
        if (started !== generation.current) return;
        setErr(e instanceof Error ? e.message : 'Resize failed.');
      }
      setProgress(Math.round(((i + 1) / batch.length) * 100));
    }
    setBusy(false);
  };

  const downloadZip = async () => {
    const ready = items.filter((i) => i.outBlob);
    if (ready.length === 0) return;
    const blob = await zipFiles(
      ready.map((i) => ({
        name: renameForOp(i.loaded.name, fmt, `${i.outWidth}x${i.outHeight}`),
        blob: i.outBlob as Blob,
      })),
    );
    downloadBlob(blob, 'oriz-resized-images.zip');
  };

  const first = items[0];
  const readyCount = items.filter((i) => i.outBlob).length;

  return (
    <div className="space-y-6">
      <FileDrop
        multiple
        compact={items.length > 0}
        onFiles={(files) => void addFiles(files)}
        label={items.length > 0 ? 'Add more images to batch' : 'Drop one or more images to resize'}
      />
      <ErrorText>{err}</ErrorText>

      <div className="grid gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="grid gap-1.5">
          <span className="text-sm font-medium">Mode</span>
          <div className="flex flex-wrap gap-1.5">
            {(['fit', 'percent', 'exact'] as const).map((m) => (
              <Button
                key={m}
                type="button"
                size="sm"
                variant={mode === m ? 'default' : 'outline'}
                onClick={() => setMode(m)}
              >
                {m === 'fit' ? 'Fit box' : m === 'percent' ? 'Percent' : 'Exact'}
              </Button>
            ))}
          </div>
        </div>

        {mode === 'percent' ? (
          <RangeField
            id="resize-pct"
            label="Scale (%)"
            value={percent}
            min={5}
            max={300}
            onChange={setPercent}
          />
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              id="resize-w"
              label={mode === 'fit' ? 'Max width' : 'Width (px)'}
              value={maxW}
              min={1}
              max={12000}
              onChange={(v) => setMaxW(Math.max(1, v || 1))}
            />
            <NumberField
              id="resize-h"
              label={mode === 'fit' ? 'Max height' : 'Height (px)'}
              value={maxH}
              min={1}
              max={12000}
              onChange={(v) => setMaxH(Math.max(1, v || 1))}
            />
          </div>
        )}

        <div className="space-y-3">
          <FormatField value={fmt} onChange={setFmt} />
          {fmt !== 'png' && (
            <RangeField
              id="resize-q"
              label="Quality"
              value={quality}
              min={10}
              max={100}
              onChange={setQuality}
            />
          )}
        </div>

        <div className="flex flex-col justify-between gap-3">
          {mode === 'fit' && (
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={upscale}
                onChange={(e) => setUpscale(e.target.checked)}
                className="size-4 accent-primary"
              />
              Allow upscaling
            </label>
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              className="flex-1"
              onClick={() => void runResize()}
              disabled={busy || items.length === 0}
            >
              {busy ? 'Resizing...' : `Resize${items.length > 1 ? ` (${items.length})` : ''}`}
            </Button>
            {items.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Clear images"
                onClick={clearAll}
              >
                <Trash2Icon className="size-4" aria-hidden="true" />
              </Button>
            )}
          </div>
        </div>
      </div>

      {busy && <Progress value={progress} aria-label="Resize progress" />}

      {items.length === 1 && first && first.afterUrl && (
        <BeforeAfter before={first.beforeUrl} after={first.afterUrl} alt={first.loaded.name} />
      )}

      {items.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusText>
              {readyCount > 0
                ? `${readyCount} resized with pica Lanczos3.`
                : `${items.length} image${items.length === 1 ? '' : 's'} queued.`}
            </StatusText>
            {readyCount > 1 && (
              <Button type="button" variant="secondary" size="sm" onClick={() => void downloadZip()}>
                <PackageIcon className="size-4" aria-hidden="true" />
                Download all as ZIP
              </Button>
            )}
          </div>
          <ul className="divide-y rounded-lg border" data-testid="result-list">
            {items.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.loaded.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {item.loaded.width}×{item.loaded.height}px ({formatFileSize(item.loaded.size)})
                    {item.outBlob && item.outWidth && item.outHeight && (
                      <>
                        {' → '}
                        <strong className="text-foreground">
                          {item.outWidth}×{item.outHeight}px
                        </strong>{' '}
                        ({formatFileSize(item.outBlob.size)})
                      </>
                    )}
                  </p>
                </div>
                {item.outBlob && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadBlob(
                        item.outBlob as Blob,
                        renameForOp(item.loaded.name, fmt, `${item.outWidth}x${item.outHeight}`),
                      )
                    }
                  >
                    <DownloadIcon className="size-4" aria-hidden="true" />
                    Download
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
