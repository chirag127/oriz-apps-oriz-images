'use client';

import { CameraIcon, CameraOffIcon, CheckIcon, CopyIcon, ExternalLinkIcon } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ErrorText, StatusText } from '@/components/tool/controls';
import { FileDrop } from '@/components/tool/FileDrop';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { isSafeActionLink } from '@/lib/qr-payload';
import { BASE_PATH } from '@/lib/seo';

interface Detected {
  readonly rawValue: string;
  readonly format: string;
}

interface Detector {
  detect(source: ImageBitmapSource): Promise<Detected[]>;
}

const FORMATS = [
  'qr_code',
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'itf',
  'aztec',
  'data_matrix',
  'pdf417',
] as const;

let detectorPromise: Promise<Detector> | null = null;

async function getDetector(): Promise<Detector> {
  detectorPromise ??= (async () => {
    const mod = await import('barcode-detector/ponyfill');
    mod.setZXingModuleOverrides({
      locateFile: (path: string, prefix: string) =>
        path.endsWith('.wasm') ? `${BASE_PATH}/wasm/zxing_reader.wasm` : prefix + path,
    });
    return new mod.BarcodeDetector({ formats: [...FORMATS] }) as unknown as Detector;
  })();
  return detectorPromise;
}

export function QrScanTool() {
  const [results, setResults] = useState<Detected[]>([]);
  const [scanning, setScanning] = useState(false);
  const [status, setStatus] = useState('');
  const [copied, setCopied] = useState('');
  const [err, setErr] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number>(0);

  const stop = useCallback(() => {
    window.clearTimeout(timerRef.current);
    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = null;
    setScanning(false);
  }, []);

  useEffect(() => stop, [stop]);

  const startCamera = async () => {
    setErr('');
    setResults([]);
    try {
      const detector = await getDetector();
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      setScanning(true);
      setStatus('Point the camera at a code.');
      const tick = async () => {
        if (!streamRef.current) return;
        if (video.readyState >= video.HAVE_ENOUGH_DATA) {
          const found = await detector.detect(video).catch(() => []);
          if (found.length > 0) {
            setResults(found.map((f) => ({ rawValue: f.rawValue, format: f.format })));
            setStatus('Code found. Camera stopped.');
            stop();
            return;
          }
        }
        timerRef.current = window.setTimeout(() => void tick(), 250);
      };
      void tick();
    } catch (e) {
      setErr(e instanceof Error ? `Camera error: ${e.message}` : 'Camera not available.');
      stop();
    }
  };

  const decodeFile = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    setErr('');
    setResults([]);
    setStatus('Reading the image...');
    try {
      const detector = await getDetector();
      const bitmap = await createImageBitmap(file);
      const found = await detector.detect(bitmap);
      bitmap.close();
      if (found.length === 0) {
        setStatus('');
        setErr('No QR code or barcode found in this image. Try a sharper, closer photo.');
        return;
      }
      setResults(found.map((f) => ({ rawValue: f.rawValue, format: f.format })));
      setStatus(`${found.length} code${found.length === 1 ? '' : 's'} found.`);
    } catch (e) {
      setStatus('');
      setErr(e instanceof Error ? e.message : 'Could not read the image.');
    }
  };

  const copy = async (value: string) => {
    await navigator.clipboard?.writeText(value);
    setCopied(value);
    setTimeout(() => setCopied(''), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <div className="flex gap-2">
            {scanning ? (
              <Button type="button" variant="outline" onClick={stop}>
                <CameraOffIcon className="size-4" aria-hidden="true" />
                Stop camera
              </Button>
            ) : (
              <Button type="button" onClick={() => void startCamera()}>
                <CameraIcon className="size-4" aria-hidden="true" />
                Scan with camera
              </Button>
            )}
          </div>
          <video
            ref={videoRef}
            className="aspect-video w-full rounded-md border bg-black object-cover"
            playsInline
            muted
            hidden={!scanning}
            aria-label="Camera preview"
          />
        </div>
        <FileDrop
          onFiles={(f) => void decodeFile(f)}
          label="Or drop an image with a code"
          hint="Screenshots and photos work. Nothing is uploaded."
        />
      </div>
      <StatusText>{status}</StatusText>
      <ErrorText>{err}</ErrorText>

      {results.length > 0 && (
        <ul className="space-y-3" data-testid="scan-results">
          {results.map((r) => (
            <li key={`${r.format}-${r.rawValue}`} className="space-y-2 rounded-lg border p-4">
              <Badge variant="secondary">{r.format.replaceAll('_', ' ')}</Badge>
              <p className="font-mono text-sm break-all">{r.rawValue}</p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => void copy(r.rawValue)}>
                  {copied === r.rawValue ? (
                    <CheckIcon className="size-4" aria-hidden="true" />
                  ) : (
                    <CopyIcon className="size-4" aria-hidden="true" />
                  )}
                  Copy
                </Button>
                {isSafeActionLink(r.rawValue) && (
                  <Button type="button" size="sm" variant="outline" asChild>
                    <a href={r.rawValue.trim()} target="_blank" rel="noopener noreferrer nofollow">
                      <ExternalLinkIcon className="size-4" aria-hidden="true" />
                      Open link
                    </a>
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
