'use client';

import { downloadAdvice, TESSERACT_LANG_BYTES } from '@chirag127/oz-ai';
import { CheckIcon, CopyIcon, DownloadIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErrorText, Field, StatusText } from '@/components/tool/controls';
import { FileDrop } from '@/components/tool/FileDrop';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { getOnDevice } from '@/lib/ai-client';
import { downloadBlob } from '@/lib/browser-image';

export const OCR_LANGUAGES: readonly { readonly code: string; readonly label: string }[] = [
  { code: 'eng', label: 'English' },
  { code: 'hin', label: 'Hindi' },
  { code: 'ben', label: 'Bengali' },
  { code: 'tam', label: 'Tamil' },
  { code: 'tel', label: 'Telugu' },
  { code: 'mar', label: 'Marathi' },
  { code: 'kan', label: 'Kannada' },
  { code: 'guj', label: 'Gujarati' },
  { code: 'mal', label: 'Malayalam' },
  { code: 'pan', label: 'Punjabi' },
  { code: 'urd', label: 'Urdu' },
];

export function OcrTool() {
  const [lang, setLang] = useState('eng');
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState('');

  const advice = downloadAdvice(TESSERACT_LANG_BYTES[lang] ?? 4_000_000);

  useEffect(() => {
    setReady(getOnDevice().isDownloaded(`tesseract-${lang}`));
  }, [lang]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const download = async () => {
    setLoading(true);
    setErr('');
    try {
      await getOnDevice().download(`tesseract-${lang}`);
      setReady(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Language pack download failed.');
    } finally {
      setLoading(false);
    }
  };

  const onFiles = (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setText('');
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
  };

  const run = async () => {
    if (!file) return;
    setBusy(true);
    setErr('');
    try {
      setText(await getOnDevice().ocr(file, { lang }));
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Text recognition failed.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-[1fr_auto] sm:items-end">
        <Field id="ocr-lang" label="Text language" hint={advice.warning}>
          <NativeSelect
            id="ocr-lang"
            className="w-full"
            value={lang}
            onChange={(e) => setLang(e.target.value)}
          >
            {OCR_LANGUAGES.map((l) => (
              <NativeSelectOption key={l.code} value={l.code}>
                {l.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        {ready ? (
          <StatusText>Language pack ready.</StatusText>
        ) : (
          <Button type="button" onClick={() => void download()} disabled={loading}>
            <DownloadIcon className="size-4" aria-hidden="true" />
            {loading ? 'Downloading...' : `Download language pack (${advice.size})`}
          </Button>
        )}
      </div>

      <FileDrop
        compact={Boolean(file)}
        onFiles={onFiles}
        label={file ? 'Choose another image' : 'Drop a scan or screenshot'}
      />
      <ErrorText>{err}</ErrorText>

      {file && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* biome-ignore lint/performance/noImgElement: blob URL preview in a static export */}
          <img
            src={previewUrl}
            alt={file.name}
            className="mx-auto max-h-96 rounded-md border object-contain"
          />
          <div className="space-y-3">
            <Button type="button" onClick={() => void run()} disabled={!ready || busy}>
              {busy ? 'Reading text...' : ready ? 'Extract text' : 'Download the language pack first'}
            </Button>
            <Field id="ocr-text" label="Extracted text">
              <Textarea id="ocr-text" rows={12} value={text} onChange={(e) => setText(e.target.value)} />
            </Field>
            {text && (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
                  {copied ? (
                    <CheckIcon className="size-4" aria-hidden="true" />
                  ) : (
                    <CopyIcon className="size-4" aria-hidden="true" />
                  )}
                  {copied ? 'Copied' : 'Copy text'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => downloadBlob(new Blob([text], { type: 'text/plain' }), 'oriz-ocr.txt')}
                >
                  <DownloadIcon className="size-4" aria-hidden="true" />
                  Save .txt
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
