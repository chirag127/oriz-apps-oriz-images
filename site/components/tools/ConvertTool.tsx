'use client';

import { DownloadIcon, PackageIcon, Trash2Icon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BeforeAfter } from '@/components/tool/BeforeAfter';
import { ErrorText, FormatField, RangeField, StatusText } from '@/components/tool/controls';
import { FileDrop } from '@/components/tool/FileDrop';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import {
  canvasToBlob,
  downloadBlob,
  drawToCanvas,
  fillFor,
  type LoadedImage,
  loadImage,
  zipFiles,
} from '@/lib/browser-image';
import { formatFileSize, type OutputFormat, renameForOp, savingsPercent } from '@/lib/image-math';

interface ConvertItem {
  readonly id: string;
  readonly loaded: LoadedImage;
  readonly beforeUrl: string;
  readonly outBlob?: Blob;
  readonly afterUrl?: string;
  readonly error?: string;
}

export function ConvertTool() {
  const [items, setItems] = useState<ConvertItem[]>([]);
  const [fmt, setFmt] = useState<OutputFormat>('webp');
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
        const previewCanvas = drawToCanvas(
          loaded.bitmap,
          Math.min(900, loaded.width),
          Math.round(loaded.height * Math.min(1, 900 / loaded.width)),
        );
        const previewBlob = await canvasToBlob(previewCanvas, 'png', 100);
        if (started !== generation.current) {
          loaded.bitmap.close();
          return;
        }
        itemsRef.current = [
          ...itemsRef.current,
          {
            id: `${file.name}-${crypto.randomUUID()}`,
            loaded,
            beforeUrl: URL.createObjectURL(previewBlob),
          },
        ];
        setItems(itemsRef.current);
      } catch (e) {
        loaded?.bitmap.close();
        if (started !== generation.current) return;
        setErr(`Could not decode ${file.name}: ${e instanceof Error ? e.message : 'unsupported file'}`);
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

  const runConvert = async () => {
    const batch = itemsRef.current;
    if (batch.length === 0) return;
    const started = generation.current;
    setBusy(true);
    setErr('');
    setProgress(0);
    for (const [i, item] of batch.entries()) {
      let updated: ConvertItem;
      try {
        const fill = fillFor(fmt);
        const canvas = drawToCanvas(
          item.loaded.bitmap,
          item.loaded.width,
          item.loaded.height,
          fill ? { fill } : {},
        );
        const blob = await canvasToBlob(canvas, fmt, quality);
        if (started !== generation.current) return;
        updated = {
          ...item,
          outBlob: blob,
          afterUrl: URL.createObjectURL(blob),
          error: undefined,
        };
        if (item.afterUrl) URL.revokeObjectURL(item.afterUrl);
      } catch (e) {
        if (started !== generation.current) return;
        updated = {
          ...item,
          error: e instanceof Error ? e.message : 'Conversion failed.',
        };
      }
      itemsRef.current = itemsRef.current.map((current) => (current.id === item.id ? updated : current));
      setItems(itemsRef.current);
      setProgress(Math.round(((i + 1) / batch.length) * 100));
    }
    setBusy(false);
  };

  const downloadZip = async () => {
    const ready = items.filter((i) => i.outBlob);
    if (ready.length === 0) return;
    const blob = await zipFiles(
      ready.map((i) => ({ name: renameForOp(i.loaded.name, fmt, 'converted'), blob: i.outBlob as Blob })),
    );
    downloadBlob(blob, `oriz-converted-${fmt}.zip`);
  };

  const first = items[0];
  const readyCount = items.filter((i) => i.outBlob).length;

  return (
    <div className="space-y-6">
      <FileDrop
        multiple
        compact={items.length > 0}
        onFiles={(files) => void addFiles(files)}
        label={
          items.length > 0 ? 'Add more images or HEIC files' : 'Drop HEIC, PNG, JPG, WebP or AVIF images'
        }
        hint="Supports iPhone .heic/.heif decoding and AVIF WASM encoding locally."
      />
      <ErrorText>{err}</ErrorText>

      <div className="grid gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-3">
        <FormatField value={fmt} onChange={setFmt} />
        {fmt !== 'png' ? (
          <RangeField id="conv-q" label="Quality" value={quality} min={10} max={100} onChange={setQuality} />
        ) : (
          <p className="self-center text-xs text-muted-foreground">PNG is lossless and keeps transparency.</p>
        )}
        <div className="flex items-end gap-2">
          <Button
            type="button"
            className="flex-1"
            onClick={() => void runConvert()}
            disabled={busy || items.length === 0}
          >
            {busy ? 'Converting...' : `Convert to ${fmt.toUpperCase()}`}
          </Button>
          {items.length > 0 && (
            <Button type="button" variant="outline" size="icon" aria-label="Clear images" onClick={clearAll}>
              <Trash2Icon className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>

      {busy && <Progress value={progress} aria-label="Conversion progress" />}

      {items.length === 1 && first && first.afterUrl && (
        <BeforeAfter before={first.beforeUrl} after={first.afterUrl} alt={first.loaded.name} />
      )}

      {items.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <StatusText>
              {readyCount > 0
                ? `${readyCount} converted to ${fmt.toUpperCase()}.`
                : `${items.length} file(s) loaded.`}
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
                  <div className="min-w-0">
                    <p className="truncate font-medium">{item.loaded.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.loaded.type || 'image'} · {formatFileSize(item.loaded.size)}
                      {item.outBlob && (
                        <>
                          {' → '}
                          <strong className="text-foreground">
                            {fmt.toUpperCase()} ({formatFileSize(item.outBlob.size)})
                          </strong>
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
                    {item.outBlob && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          downloadBlob(item.outBlob as Blob, renameForOp(item.loaded.name, fmt, 'converted'))
                        }
                      >
                        <DownloadIcon className="size-4" aria-hidden="true" />
                        Download
                      </Button>
                    )}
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
