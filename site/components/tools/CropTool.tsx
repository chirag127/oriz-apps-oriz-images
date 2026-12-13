'use client';

import {
  DownloadIcon,
  FlipHorizontal2Icon,
  FlipVertical2Icon,
  RotateCcwIcon,
  RotateCwIcon,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorText, FormatField, NumberField, RangeField } from '@/components/tool/controls';
import { FileDrop } from '@/components/tool/FileDrop';
import { Button } from '@/components/ui/button';
import {
  canvasToBlob,
  downloadBlob,
  drawToCanvas,
  fillFor,
  type LoadedImage,
  loadImage,
  orientCanvas,
} from '@/lib/browser-image';
import {
  type CropRect,
  centerCoverCrop,
  clampCrop,
  formatFileSize,
  type OutputFormat,
  renameForOp,
} from '@/lib/image-math';

const ASPECTS: readonly {
  readonly id: string;
  readonly label: string;
  readonly w?: number;
  readonly h?: number;
}[] = [
  { id: 'free', label: 'Free' },
  { id: '1:1', label: '1:1', w: 1, h: 1 },
  { id: '4:3', label: '4:3', w: 4, h: 3 },
  { id: '16:9', label: '16:9', w: 16, h: 9 },
  { id: '3.5:4.5', label: '3.5×4.5', w: 35, h: 45 },
  { id: '2:3', label: '2:3', w: 2, h: 3 },
];

export function CropTool() {
  const [img, setImg] = useState<LoadedImage | null>(null);
  const [rotate, setRotate] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [workDims, setWorkDims] = useState({ width: 0, height: 0 });
  const [rect, setRect] = useState<CropRect>({ x: 0, y: 0, width: 100, height: 100 });
  const [aspectId, setAspectId] = useState('free');
  const [fmt, setFmt] = useState<OutputFormat>('jpeg');
  const [quality, setQuality] = useState(88);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const wrapRef = useRef<HTMLDivElement>(null);
  const dragMode = useRef<'none' | 'move' | 'resize'>('none');
  const dragStart = useRef({ mx: 0, my: 0, rect: { x: 0, y: 0, width: 100, height: 100 } });

  const orientedCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const rebuildOriented = useCallback(
    (source: LoadedImage, r: 0 | 90 | 180 | 270, fh: boolean, fv: boolean) => {
      const oriented = orientCanvas(source.bitmap, r, fh, fv);
      orientedCanvasRef.current = oriented;
      setWorkDims({ width: oriented.width, height: oriented.height });
      setPreviewUrl(oriented.toDataURL('image/jpeg', 0.85));
      setRect({
        x: Math.round(oriented.width * 0.1),
        y: Math.round(oriented.height * 0.1),
        width: Math.max(1, Math.round(oriented.width * 0.8)),
        height: Math.max(1, Math.round(oriented.height * 0.8)),
      });
      setOutBlob(null);
    },
    [],
  );

  const onFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setErr('');
    try {
      const loaded = await loadImage(file);
      img?.bitmap.close();
      setImg(loaded);
      setRotate(0);
      setFlipH(false);
      setFlipV(false);
      setAspectId('free');
      rebuildOriented(loaded, 0, false, false);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not decode image.');
    }
  };

  useEffect(() => {
    return () => {
      img?.bitmap.close();
    };
  }, [img]);

  const applyOrientation = (nextRot: 0 | 90 | 180 | 270, nextFh: boolean, nextFv: boolean) => {
    setRotate(nextRot);
    setFlipH(nextFh);
    setFlipV(nextFv);
    if (img) rebuildOriented(img, nextRot, nextFh, nextFv);
  };

  const selectAspect = (id: string) => {
    setAspectId(id);
    const chosen = ASPECTS.find((a) => a.id === id);
    if (chosen?.w && chosen?.h && workDims.width > 0 && workDims.height > 0) {
      setRect(centerCoverCrop(workDims.width, workDims.height, chosen.w, chosen.h));
    }
  };

  const beginDrag = (mode: 'move' | 'resize', e: React.PointerEvent) => {
    e.stopPropagation();
    dragMode.current = mode;
    dragStart.current = { mx: e.clientX, my: e.clientY, rect };
    const onMove = (ev: PointerEvent) => {
      const el = wrapRef.current;
      if (!el || dragMode.current === 'none' || workDims.width <= 0) return;
      const box = el.getBoundingClientRect();
      const dx = Math.round(((ev.clientX - dragStart.current.mx) / box.width) * workDims.width);
      const dy = Math.round(((ev.clientY - dragStart.current.my) / box.height) * workDims.height);
      const s = dragStart.current.rect;
      if (dragMode.current === 'move') {
        const nx = Math.min(Math.max(0, s.x + dx), workDims.width - s.width);
        const ny = Math.min(Math.max(0, s.y + dy), workDims.height - s.height);
        setRect({ ...s, x: nx, y: ny });
      } else {
        const chosen = ASPECTS.find((a) => a.id === aspectId);
        const nw = Math.max(16, s.width + dx);
        let nh = Math.max(16, s.height + dy);
        if (chosen?.w && chosen?.h) {
          nh = Math.max(16, Math.round((nw * chosen.h) / chosen.w));
        }
        setRect(clampCrop(s.x, s.y, nw, nh, workDims.width, workDims.height));
      }
    };
    const onUp = () => {
      dragMode.current = 'none';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const applyCrop = async () => {
    const source = orientedCanvasRef.current;
    if (!source) return;
    setBusy(true);
    setErr('');
    try {
      const clean = clampCrop(rect.x, rect.y, rect.width, rect.height, source.width, source.height);
      const fill = fillFor(fmt);
      const out = drawToCanvas(source, clean.width, clean.height, { crop: clean, ...(fill ? { fill } : {}) });
      const blob = await canvasToBlob(out, fmt, quality);
      setOutBlob(blob);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Crop failed.');
    } finally {
      setBusy(false);
    }
  };

  const pct = (v: number, total: number) => (total > 0 ? `${(v / total) * 100}%` : '0%');

  return (
    <div className="space-y-6">
      <FileDrop
        compact={Boolean(img)}
        onFiles={(files) => void onFile(files)}
        label={img ? 'Load another image' : 'Drop an image to crop or rotate'}
      />
      <ErrorText>{err}</ErrorText>

      {img && previewUrl && (
        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => applyOrientation(((rotate + 270) % 360) as 0 | 90 | 180 | 270, flipH, flipV)}
              >
                <RotateCcwIcon className="size-4" aria-hidden="true" />
                Rotate left
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => applyOrientation(((rotate + 90) % 360) as 0 | 90 | 180 | 270, flipH, flipV)}
              >
                <RotateCwIcon className="size-4" aria-hidden="true" />
                Rotate right
              </Button>
              <Button
                type="button"
                size="sm"
                variant={flipH ? 'default' : 'outline'}
                onClick={() => applyOrientation(rotate, !flipH, flipV)}
              >
                <FlipHorizontal2Icon className="size-4" aria-hidden="true" />
                Flip H
              </Button>
              <Button
                type="button"
                size="sm"
                variant={flipV ? 'default' : 'outline'}
                onClick={() => applyOrientation(rotate, flipH, !flipV)}
              >
                <FlipVertical2Icon className="size-4" aria-hidden="true" />
                Flip V
              </Button>
            </div>

            <div
              ref={wrapRef}
              className="relative mx-auto w-fit max-w-full touch-none overflow-hidden rounded-md border bg-muted select-none"
            >
              {/* biome-ignore lint/performance/noImgElement: canvas preview data URL */}
              <img
                src={previewUrl}
                alt={img.name}
                className="block max-h-[26rem] max-w-full"
                draggable={false}
              />
              <div
                aria-hidden="true"
                className="absolute cursor-move border-2 border-primary bg-primary/15 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
                style={{
                  left: pct(rect.x, workDims.width),
                  top: pct(rect.y, workDims.height),
                  width: pct(rect.width, workDims.width),
                  height: pct(rect.height, workDims.height),
                }}
                onPointerDown={(e) => beginDrag('move', e)}
              >
                <div
                  aria-hidden="true"
                  className="absolute -right-2 -bottom-2 size-4 cursor-nwse-resize rounded-sm border-2 border-background bg-primary"
                  onPointerDown={(e) => beginDrag('resize', e)}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Source: {workDims.width}×{workDims.height}px · Selection: {rect.width}×{rect.height}px at (
              {rect.x}, {rect.y})
            </p>
          </div>

          <div className="space-y-4 rounded-lg border bg-muted/30 p-4">
            <div className="space-y-1.5">
              <span className="text-sm font-medium">Aspect ratio</span>
              <div className="flex flex-wrap gap-1.5">
                {ASPECTS.map((a) => (
                  <Button
                    key={a.id}
                    type="button"
                    size="xs"
                    variant={aspectId === a.id ? 'default' : 'outline'}
                    onClick={() => selectAspect(a.id)}
                  >
                    {a.label}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <NumberField
                id="crop-x"
                label="X (px)"
                value={rect.x}
                min={0}
                max={Math.max(0, workDims.width - 1)}
                onChange={(v) =>
                  setRect((r) => clampCrop(v, r.y, r.width, r.height, workDims.width, workDims.height))
                }
              />
              <NumberField
                id="crop-y"
                label="Y (px)"
                value={rect.y}
                min={0}
                max={Math.max(0, workDims.height - 1)}
                onChange={(v) =>
                  setRect((r) => clampCrop(r.x, v, r.width, r.height, workDims.width, workDims.height))
                }
              />
              <NumberField
                id="crop-w"
                label="Width (px)"
                value={rect.width}
                min={1}
                max={workDims.width}
                onChange={(v) =>
                  setRect((r) => clampCrop(r.x, r.y, v, r.height, workDims.width, workDims.height))
                }
              />
              <NumberField
                id="crop-h"
                label="Height (px)"
                value={rect.height}
                min={1}
                max={workDims.height}
                onChange={(v) =>
                  setRect((r) => clampCrop(r.x, r.y, r.width, v, workDims.width, workDims.height))
                }
              />
            </div>

            <FormatField value={fmt} onChange={setFmt} />
            {fmt !== 'png' && (
              <RangeField
                id="crop-q"
                label="Quality"
                value={quality}
                min={10}
                max={100}
                onChange={setQuality}
              />
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <Button type="button" onClick={() => void applyCrop()} disabled={busy}>
                {busy ? 'Cropping...' : 'Apply crop'}
              </Button>
              {outBlob && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => downloadBlob(outBlob, renameForOp(img.name, fmt, 'cropped'))}
                >
                  <DownloadIcon className="size-4" aria-hidden="true" />
                  Download ({formatFileSize(outBlob.size)})
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
