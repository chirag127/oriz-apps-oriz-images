'use client';

import { DownloadIcon, PrinterIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorText, Field, NumberField, RangeField } from '@/components/tool/controls';
import { FileDrop } from '@/components/tool/FileDrop';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import {
  canvasToBlob,
  context2d,
  createCanvas,
  downloadBlob,
  drawToCanvas,
  type LoadedImage,
  loadImage,
} from '@/lib/browser-image';
import { formatFileSize, renameForOp, searchQualityForTarget } from '@/lib/image-math';
import { PRINT_SHEET, photoSizeOnSheet, printSheetLayout, zoomCrop } from '@/lib/photo-frame';
import { getPhotoPreset, PHOTO_PRESETS } from '@/lib/presets';

export function PassportPhotoTool() {
  const [presetId, setPresetId] = useState('ibps-photo');
  const preset = getPhotoPreset(presetId);

  const [widthPx, setWidthPx] = useState(preset.widthPx);
  const [heightPx, setHeightPx] = useState(preset.heightPx);
  const [dpi, setDpi] = useState(preset.dpi);
  const [maxKb, setMaxKb] = useState(preset.maxKb);
  const [bgColor, setBgColor] = useState(preset.background);
  const [zoom, setZoom] = useState(1);
  const [offsetX, setOffsetX] = useState(0);
  const [offsetY, setOffsetY] = useState(-0.15);

  const [img, setImg] = useState<LoadedImage | null>(null);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);
  const [outQuality, setOutQuality] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const previewRef = useRef<HTMLCanvasElement>(null);

  const selectPreset = (id: string) => {
    const next = getPhotoPreset(id);
    setPresetId(id);
    setWidthPx(next.widthPx);
    setHeightPx(next.heightPx);
    setDpi(next.dpi);
    setMaxKb(next.maxKb);
    setBgColor(next.background);
    setOutBlob(null);
  };

  useEffect(() => {
    return () => {
      img?.bitmap.close();
    };
  }, [img]);

  const drawPreview = useCallback(() => {
    const canvas = previewRef.current;
    if (!canvas || !img) return;
    canvas.width = Math.max(1, widthPx);
    canvas.height = Math.max(1, heightPx);
    const ctx = context2d(canvas);
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const crop = zoomCrop(img.width, img.height, canvas.width, canvas.height, zoom, offsetX, offsetY);
    ctx.drawImage(img.bitmap, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height);
  }, [img, widthPx, heightPx, bgColor, zoom, offsetX, offsetY]);

  useEffect(() => {
    drawPreview();
  }, [drawPreview]);

  const onFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setErr('');
    try {
      const loaded = await loadImage(file);
      img?.bitmap.close();
      setImg(loaded);
      setOutBlob(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not decode photo.');
    }
  };

  const renderExactCanvas = (): HTMLCanvasElement => {
    if (!img) throw new Error('Load a photo first.');
    const crop = zoomCrop(img.width, img.height, widthPx, heightPx, zoom, offsetX, offsetY);
    return drawToCanvas(img.bitmap, widthPx, heightPx, { fill: bgColor, crop });
  };

  const generatePortalPhoto = async () => {
    if (!img) return;
    setBusy(true);
    setErr('');
    try {
      const canvas = renderExactCanvas();
      const res = await searchQualityForTarget<Blob>({
        targetBytes: Math.max(5, maxKb) * 1024,
        minQ: 10,
        maxQ: 96,
        maxIterations: 9,
        encode: async (q) => {
          const blob = await canvasToBlob(canvas, 'jpeg', q);
          return { value: blob, size: blob.size };
        },
      });
      setOutBlob(res.value);
      setOutQuality(res.quality);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not create photo.');
    } finally {
      setBusy(false);
    }
  };

  const downloadPrintSheet = async () => {
    if (!img) return;
    setBusy(true);
    setErr('');
    try {
      const single = renderExactCanvas();
      const onSheet = photoSizeOnSheet(widthPx, heightPx, dpi);
      const layout = printSheetLayout(onSheet.w, onSheet.h);
      if (layout.cells.length === 0) {
        throw new Error('This photo size is larger than a 4×6 inch sheet.');
      }
      const sheet = createCanvas(PRINT_SHEET.width, PRINT_SHEET.height);
      const ctx = context2d(sheet);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sheet.width, sheet.height);
      ctx.strokeStyle = '#d4d4d4';
      ctx.lineWidth = 2;
      for (const cell of layout.cells) {
        ctx.drawImage(single, cell.x, cell.y, layout.photoW, layout.photoH);
        ctx.strokeRect(cell.x, cell.y, layout.photoW, layout.photoH);
      }
      const blob = await canvasToBlob(sheet, 'jpeg', 95);
      downloadBlob(blob, renameForOp(img.name, 'jpeg', `${presetId}-4x6-sheet`));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not build print sheet.');
    } finally {
      setBusy(false);
    }
  };

  const onSheetDims = photoSizeOnSheet(widthPx, heightPx, dpi);
  const sheetCount = printSheetLayout(onSheetDims.w, onSheetDims.h).cells.length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field id="photo-preset" label="Exam or ID preset" className="sm:col-span-2">
          <NativeSelect
            id="photo-preset"
            className="w-full"
            value={presetId}
            onChange={(e) => selectPreset(e.target.value)}
          >
            {PHOTO_PRESETS.map((p) => (
              <NativeSelectOption key={p.id} value={p.id}>
                {p.name} ({p.widthPx}×{p.heightPx}px, max {p.maxKb} KB)
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <NumberField
          id="pp-w"
          label="Width (px)"
          value={widthPx}
          min={40}
          max={2400}
          onChange={(v) => setWidthPx(Math.max(40, v || 200))}
        />
        <NumberField
          id="pp-h"
          label="Height (px)"
          value={heightPx}
          min={40}
          max={2400}
          onChange={(v) => setHeightPx(Math.max(40, v || 230))}
        />
        <NumberField
          id="pp-kb"
          label="Max file size (KB)"
          value={maxKb}
          min={5}
          max={2048}
          onChange={(v) => setMaxKb(Math.max(5, v || 50))}
        />
        <NumberField
          id="pp-dpi"
          label="Print DPI"
          value={dpi}
          min={72}
          max={600}
          onChange={(v) => setDpi(Math.max(72, v || 300))}
        />
        <Field id="pp-bg" label="Background color">
          <div className="flex items-center gap-2">
            <input
              id="pp-bg"
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="h-9 w-12 cursor-pointer rounded border bg-background p-0.5"
            />
            <span className="font-mono text-xs text-muted-foreground">{bgColor}</span>
          </div>
        </Field>
        <p className="self-center text-xs text-muted-foreground">{preset.note}</p>
      </div>

      <FileDrop
        compact={Boolean(img)}
        onFiles={(files) => void onFile(files)}
        label={img ? 'Choose a different photo' : 'Drop your portrait or signature image'}
      />
      <ErrorText>{err}</ErrorText>

      {img && (
        <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
          <div className="flex flex-col items-center justify-center gap-3 rounded-lg border bg-muted/20 p-4">
            <canvas
              ref={previewRef}
              aria-label="Passport photo preview"
              className="max-h-80 max-w-full rounded border shadow-xs"
            />
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-muted-foreground">
              <Badge variant="outline">
                {widthPx}×{heightPx}px
              </Badge>
              <Badge variant="outline">{preset.physicalLabel}</Badge>
              {outBlob && (
                <Badge variant="secondary">
                  Ready: {formatFileSize(outBlob.size)} (Q{outQuality})
                </Badge>
              )}
            </div>
          </div>

          <div className="space-y-4 rounded-lg border p-4">
            <RangeField
              id="pp-zoom"
              label="Zoom (%)"
              value={Math.round(zoom * 100)}
              min={100}
              max={350}
              step={5}
              onChange={(v) => setZoom(v / 100)}
            />
            <RangeField
              id="pp-ox"
              label="Horizontal framing"
              value={Math.round(offsetX * 100)}
              min={-50}
              max={50}
              onChange={(v) => setOffsetX(v / 100)}
            />
            <RangeField
              id="pp-oy"
              label="Vertical framing"
              value={Math.round(offsetY * 100)}
              min={-50}
              max={50}
              onChange={(v) => setOffsetY(v / 100)}
            />

            <div className="flex flex-wrap gap-2 pt-2">
              <Button type="button" onClick={() => void generatePortalPhoto()} disabled={busy}>
                {busy ? 'Sizing...' : `Build JPG (≤ ${maxKb} KB)`}
              </Button>
              {outBlob && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => downloadBlob(outBlob, renameForOp(img.name, 'jpeg', presetId))}
                >
                  <DownloadIcon className="size-4" aria-hidden="true" />
                  Download JPG
                </Button>
              )}
              {sheetCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void downloadPrintSheet()}
                  disabled={busy}
                >
                  <PrinterIcon className="size-4" aria-hidden="true" />
                  4×6 sheet ({sheetCount} copies)
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
