'use client';

import { downloadAdvice, onDeviceModel } from '@chirag127/oz-ai';
import { DownloadIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BeforeAfter } from '@/components/tool/BeforeAfter';
import { ErrorText, Field, StatusText } from '@/components/tool/controls';
import { FileDrop } from '@/components/tool/FileDrop';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Progress } from '@/components/ui/progress';
import { getOnDevice } from '@/lib/ai-client';
import { canvasToBlob, context2d, createCanvas, downloadBlob } from '@/lib/browser-image';
import { formatFileSize, renameForOp } from '@/lib/image-math';

type ModelId = 'modnet' | 'birefnet-lite';

interface RawImageLike {
  readonly width: number;
  readonly height: number;
  toCanvas(): CanvasImageSource;
}

function firstRaw(out: unknown): RawImageLike {
  const value = Array.isArray(out) ? out[0] : out;
  if (!value || typeof (value as RawImageLike).toCanvas !== 'function') {
    throw new Error('The model returned no image.');
  }
  return value as RawImageLike;
}

export function BackgroundRemoveTool() {
  const [model, setModel] = useState<ModelId>('modnet');
  const [ready, setReady] = useState(false);
  const [dlProgress, setDlProgress] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [beforeUrl, setBeforeUrl] = useState('');
  const [cutout, setCutout] = useState<HTMLCanvasElement | null>(null);
  const [bg, setBg] = useState<'transparent' | 'color'>('transparent');
  const [bgColor, setBgColor] = useState('#ffffff');
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const info = onDeviceModel(model);
  const advice = downloadAdvice(info.bytes);

  useEffect(() => {
    setReady(getOnDevice().isDownloaded(model));
  }, [model]);

  useEffect(() => {
    return () => {
      if (beforeUrl) URL.revokeObjectURL(beforeUrl);
      if (resultUrl) URL.revokeObjectURL(resultUrl);
    };
  }, [beforeUrl, resultUrl]);

  useEffect(() => {
    if (!cutout) return;
    let cancelled = false;
    const canvas = createCanvas(cutout.width, cutout.height);
    const ctx = context2d(canvas);
    if (bg === 'color') {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(cutout, 0, 0);
    void canvasToBlob(canvas, bg === 'color' ? 'jpeg' : 'png', 92).then((blob) => {
      if (cancelled) return;
      setResultBlob(blob);
      setResultUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(blob);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [cutout, bg, bgColor]);

  const download = async () => {
    setErr('');
    setDlProgress(0);
    try {
      await getOnDevice().download(model, { onProgress: (p) => setDlProgress(Math.round(p.fraction * 100)) });
      setReady(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Model download failed.');
    } finally {
      setDlProgress(null);
    }
  };

  const onFiles = (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setCutout(null);
    setResultBlob(null);
    setBeforeUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
  };

  const run = async () => {
    if (!file || !beforeUrl) return;
    setBusy(true);
    setErr('');
    try {
      const out = await getOnDevice().removeBackground(beforeUrl, { model });
      const raw = firstRaw(out);
      const canvas = createCanvas(raw.width, raw.height);
      context2d(canvas).drawImage(raw.toCanvas(), 0, 0);
      setCutout(canvas);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Background removal failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field
          id="bg-model"
          label="On-device model"
          hint={`${info.label}. License ${info.license}. ${advice.warning ?? ''}`}
        >
          <NativeSelect
            id="bg-model"
            className="w-full"
            value={model}
            onChange={(e) => setModel(e.target.value as ModelId)}
          >
            <NativeSelectOption value="modnet">
              MODNet, portraits ({formatFileSize(onDeviceModel('modnet').bytes)})
            </NativeSelectOption>
            <NativeSelectOption value="birefnet-lite">
              BiRefNet-lite HD, needs WebGPU ({formatFileSize(onDeviceModel('birefnet-lite').bytes)})
            </NativeSelectOption>
          </NativeSelect>
        </Field>
        {ready ? (
          <StatusText>Model ready on this device.</StatusText>
        ) : (
          <Button type="button" onClick={() => void download()} disabled={dlProgress !== null}>
            <DownloadIcon className="size-4" aria-hidden="true" />
            Download model ({advice.size})
          </Button>
        )}
      </div>
      {dlProgress !== null && <Progress value={dlProgress} aria-label="Model download progress" />}

      <FileDrop
        compact={Boolean(file)}
        onFiles={onFiles}
        label={file ? 'Choose another photo' : 'Drop a photo'}
      />
      <ErrorText>{err}</ErrorText>

      {file && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <Button type="button" onClick={() => void run()} disabled={!ready || busy}>
              {busy ? 'Removing background...' : ready ? 'Remove background' : 'Download the model first'}
            </Button>
            <div className="flex gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={bg === 'transparent' ? 'default' : 'outline'}
                onClick={() => setBg('transparent')}
              >
                Transparent PNG
              </Button>
              <Button
                type="button"
                size="sm"
                variant={bg === 'color' ? 'default' : 'outline'}
                onClick={() => setBg('color')}
              >
                Solid color
              </Button>
            </div>
            {bg === 'color' && (
              <label className="inline-flex items-center gap-2 text-sm">
                Color
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-8 w-10 cursor-pointer rounded border bg-background p-0.5"
                />
              </label>
            )}
            {resultBlob && file && (
              <Button
                type="button"
                variant="secondary"
                onClick={() =>
                  downloadBlob(resultBlob, renameForOp(file.name, bg === 'color' ? 'jpeg' : 'png', 'no-bg'))
                }
              >
                <DownloadIcon className="size-4" aria-hidden="true" />
                Download ({formatFileSize(resultBlob.size)})
              </Button>
            )}
          </div>
          {resultUrl ? (
            <BeforeAfter before={beforeUrl} after={resultUrl} alt={file.name} />
          ) : (
            // biome-ignore lint/performance/noImgElement: blob URL preview in a static export
            <img
              src={beforeUrl}
              alt={file.name}
              className="mx-auto max-h-96 rounded-md border object-contain"
            />
          )}
        </div>
      )}
    </div>
  );
}
