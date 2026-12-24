'use client';

import { DownloadIcon, PackageIcon, Trash2Icon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BeforeAfter } from '@/components/tool/BeforeAfter';
import { ErrorText, FormatField, NumberField, RangeField, StatusText } from '@/components/tool/controls';
import { FileDrop } from '@/components/tool/FileDrop';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  canvasToBlob,
  compressToTarget,
  downloadBlob,
  drawToCanvas,
  fillFor,
  type LoadedImage,
  loadImage,
  zipFiles,
} from '@/lib/browser-image';
import { formatFileSize, type OutputFormat, renameForOp, savingsPercent } from '@/lib/image-math';
import { TARGET_KB_PRESETS } from '@/lib/presets';

interface BatchItem {
  readonly id: string;
  readonly loaded: LoadedImage;
  readonly beforeUrl: string;
  readonly outBlob?: Blob;
  readonly afterUrl?: string;
  readonly outWidth?: number;
  readonly outHeight?: number;
  readonly usedQuality?: number;
  readonly hitTarget?: boolean;
  readonly error?: string;
}

export function CompressTool() {
  const [items, setItems] = useState<BatchItem[]>([]);
  const [mode, setMode] = useState<'target' | 'quality'>('target');
  const [targetKb, setTargetKb] = useState(50);
  const [quality, setQuality] = useState(78);
  const [fmt, setFmt] = useState<OutputFormat>('jpeg');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [err, setErr] = useState('');

  const itemsRef = useRef(items);
  useEffect(() => {
    itemsRef.current = items;
  }, [items]);
  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        item.loaded.bitmap.close();
        URL.revokeObjectURL(item.beforeUrl);
        if (item.afterUrl) URL.revokeObjectURL(item.afterUrl);
      }
    };
  }, []);

  const addFiles = useCallback(async (files: File[]) => {
    setErr('');
    const next: BatchItem[] = [];
    for (const file of files) {
      try {
        const loaded = await loadImage(file);
        next.push({
          id: `${file.name}-${file.size}-${crypto.randomUUID()}`,
          loaded,
          beforeUrl: URL.createObjectURL(file),
        });
      } catch (e) {
        setErr(`Could not open ${file.name}: ${e instanceof Error ? e.message : 'invalid image'}`);
      }
    }
    if (next.length > 0) setItems((prev) => [...prev, ...next]);
  }, []);

  const clearAll = () => {
    for (const item of items) {
      item.loaded.bitmap.close();
      URL.revokeObjectURL(item.beforeUrl);
      if (item.afterUrl) URL.revokeObjectURL(item.afterUrl);
    }
    setItems([]);
    setErr('');
  };

  const removeOne = (id: string) => {
    setItems((prev) => {
      const found = prev.find((i) => i.id === id);
      if (found) {
        found.loaded.bitmap.close();
        URL.revokeObjectURL(found.beforeUrl);
        if (found.afterUrl) URL.revokeObjectURL(found.afterUrl);
      }
      return prev.filter((i) => i.id !== id);
    });
  };

  const runCompress = async () => {
    if (items.length === 0) return;
    setBusy(true);
    setErr('');
    setProgress(0);
    const targetBytes = Math.max(1, targetKb) * 1024;
    const updated: BatchItem[] = [];

    for (const [i, item] of items.entries()) {
      if (item.afterUrl) URL.revokeObjectURL(item.afterUrl);
      try {
        if (mode === 'target') {
          const res = await compressToTarget(item.loaded, fmt, targetBytes);
          updated.push({
            ...item,
            outBlob: res.blob,
            afterUrl: URL.createObjectURL(res.blob),
            outWidth: res.width,
            outHeight: res.height,
            usedQuality: res.quality,
            hitTarget: res.hitTarget,
            error: undefined,
          });
        } else {
          const fill = fillFor(fmt);
          const canvas = drawToCanvas(
            item.loaded.bitmap,
            item.loaded.width,
            item.loaded.height,
            fill ? { fill } : {},
          );
          const blob = await canvasToBlob(canvas, fmt, quality);
          updated.push({
            ...item,
            outBlob: blob,
            afterUrl: URL.createObjectURL(blob),
            outWidth: item.loaded.width,
            outHeight: item.loaded.height,
            usedQuality: quality,
            hitTarget: true,
            error: undefined,
          });
        }
      } catch (e) {
        updated.push({
          ...item,
          outBlob: undefined,
          afterUrl: undefined,
          error: e instanceof Error ? e.message : 'Compression failed.',
        });
      }
      setProgress(Math.round(((i + 1) / items.length) * 100));
    }
    setItems(updated);
    setBusy(false);
  };

  const downloadZip = async () => {
    const ready = items.filter((i) => i.outBlob);
    if (ready.length === 0) return;
    const blob = await zipFiles(
      ready.map((i) => ({
        name: renameForOp(i.loaded.name, fmt, mode === 'target' ? `${targetKb}kb` : 'compressed'),
        blob: i.outBlob as Blob,
      })),
    );
    downloadBlob(blob, 'oriz-compressed-images.zip');
  };

  const first = items[0];
  const readyCount = items.filter((i) => i.outBlob).length;

  return (
    <div className="space-y-6">
      <FileDrop
        multiple
        compact={items.length > 0}
        onFiles={(files) => void addFiles(files)}
        label={items.length > 0 ? 'Add more images' : 'Drop images here or click to choose'}
      />
      <ErrorText>{err}</ErrorText>

      <div className="grid gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="grid gap-1.5">
          <span className="text-sm font-medium">Mode</span>
          <div className="flex gap-1.5">
            <Button
              type="button"
              size="sm"
              variant={mode === 'target' ? 'default' : 'outline'}
              onClick={() => setMode('target')}
            >
              Target KB
            </Button>
            <Button
              type="button"
              size="sm"
              variant={mode === 'quality' ? 'default' : 'outline'}
              onClick={() => setMode('quality')}
            >
              Quality
            </Button>
          </div>
        </div>

        {mode === 'target' ? (
          <NumberField
            id="target-kb"
            label="Max size (KB)"
            value={targetKb}
            min={5}
            max={10240}
            step={5}
            onChange={(v) => setTargetKb(Math.max(1, v || 50))}
          />
        ) : (
          <RangeField
            id="compress-q"
            label="Quality"
            value={quality}
            min={5}
            max={100}
            onChange={setQuality}
          />
        )}

        <FormatField value={fmt} onChange={setFmt} />

        <div className="flex items-end gap-2">
          <Button
            type="button"
            className="flex-1"
            onClick={() => void runCompress()}
            disabled={busy || items.length === 0}
          >
            {busy ? 'Compressing...' : `Compress${items.length > 1 ? ` (${items.length})` : ''}`}
          </Button>
          {items.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Clear all images"
              onClick={clearAll}
            >
              <Trash2Icon className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {mode === 'target' && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Quick KB caps:</span>
          {TARGET_KB_PRESETS.map((kb) => (
            <Button
              key={kb}
              type="button"
              size="xs"
              variant={targetKb === kb ? 'default' : 'outline'}
              onClick={() => setTargetKb(kb)}
            >
              {kb >= 1024 ? '1 MB' : `${kb} KB`}
            </Button>
          ))}
        </div>
      )}

      {busy && <Progress value={progress} aria-label="Compression progress" />}

      {items.length === 1 && first && (
        <div className="space-y-3">
          {first.afterUrl ? (
            <BeforeAfter before={first.beforeUrl} after={first.afterUrl} alt={first.loaded.name} />
          ) : (
            // biome-ignore lint/performance/noImgElement: blob URL preview in static export
            <img
              src={first.beforeUrl}
              alt={first.loaded.name}
              className="mx-auto max-h-96 rounded-md border object-contain"
            />
          )}
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusText>
              {readyCount > 0
                ? `${readyCount} of ${items.length} compressed.`
                : `${items.length} image${items.length === 1 ? '' : 's'} ready.`}
            </StatusText>
            {readyCount > 1 && (
              <Button type="button" variant="secondary" size="sm" onClick={() => void downloadZip()}>
                <PackageIcon className="size-4" aria-hidden="true" />
                Download all as ZIP
              </Button>
            )}
          </div>

          <ul className="divide-y rounded-lg border" data-testid="result-list">
            {items.map((item) => {
              const saved = item.outBlob ? savingsPercent(item.loaded.size, item.outBlob.size) : null;
              return (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0 space-y-0.5">
                    <p className="truncate font-medium">{item.loaded.name}</p>
                    <p className="text-xs text-muted-foreground">
                      Original: {item.loaded.width}×{item.loaded.height}px ·{' '}
                      {formatFileSize(item.loaded.size)}
                      {item.outBlob && (
                        <>
                          {' → '}
                          <strong className="text-foreground">{formatFileSize(item.outBlob.size)}</strong>
                          {item.outWidth && item.outHeight && ` (${item.outWidth}×${item.outHeight}px`}
                          {item.usedQuality ? `, Q${item.usedQuality})` : ')'}
                        </>
                      )}
                    </p>
                    {item.error && <ErrorText>{item.error}</ErrorText>}
                  </div>
                  <div className="flex items-center gap-2">
                    {saved !== null && (
                      <Badge variant={saved >= 0 ? 'secondary' : 'outline'}>
                        {saved >= 0 ? `-${saved}%` : `+${-saved}%`}
                      </Badge>
                    )}
                    {item.hitTarget === false && <Badge variant="destructive">Above target</Badge>}
                    {item.outBlob && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          downloadBlob(
                            item.outBlob as Blob,
                            renameForOp(
                              item.loaded.name,
                              fmt,
                              mode === 'target' ? `${targetKb}kb` : 'compressed',
                            ),
                          )
                        }
                      >
                        <DownloadIcon className="size-4" aria-hidden="true" />
                        Download
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Remove ${item.loaded.name}`}
                      onClick={() => removeOne(item.id)}
                    >
                      <Trash2Icon className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
