'use client';

import { AI_THIRD_PARTY_NOTICE, downloadAdvice, onDeviceModel } from '@chirag127/oriz-ai';
import { AiConsentDialog, useAiConsent } from '@chirag127/oriz-ai-settings';
import { Button, Progress, Textarea } from '@chirag127/oriz-ui';
import { CheckIcon, CopyIcon, DownloadIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Assist } from '@/components/ai/Assist';
import { ErrorText, Field, StatusText } from '@/components/tool/controls';
import { FileDrop } from '@/components/tool/FileDrop';
import { getAiClient, getAiSettingsStore, getOnDevice, tryChromeImagePrompt } from '@/lib/ai-client';
import { privacyForFeature } from '@/lib/ai-features';
import { type LoadedImage, loadImage, previewDataUrl } from '@/lib/browser-image';

const PROMPT =
  'Write one concise alt text sentence (at most 20 words) that describes this image. Plain text only.';

export function htmlImgSnippet(alt: string, src = 'image.jpg'): string {
  const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<img src="${escape(src)}" alt="${escape(alt)}">`;
}

export function AltTextTool() {
  const consent = useAiConsent();
  const [asking, setAsking] = useState(false);
  const [img, setImg] = useState<LoadedImage | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [alt, setAlt] = useState('');
  const [source, setSource] = useState('');
  const [vlmReady, setVlmReady] = useState(false);
  const [dl, setDl] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState('');
  const [err, setErr] = useState('');
  const loadSequence = useRef(0);

  const vlm = onDeviceModel('smolvlm-256m');
  const advice = downloadAdvice(vlm.bytes);

  useEffect(() => {
    setVlmReady(getOnDevice().isDownloaded('smolvlm-256m'));
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => () => img?.bitmap.close(), [img]);
  useEffect(() => () => { loadSequence.current += 1; }, []);

  const onFiles = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    const sequence = ++loadSequence.current;
    setErr('');
    try {
      const loaded = await loadImage(f);
      if (sequence !== loadSequence.current) {
        loaded.bitmap.close();
        return;
      }
      setImg(loaded);
      setAlt('');
      setSource('');
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(f);
      });
    } catch (e) {
      if (sequence === loadSequence.current) setErr(e instanceof Error ? e.message : 'Could not open image.');
    }
  };

  const runLocal = async () => {
    if (!img) return;
    setBusy(true);
    setErr('');
    try {
      const chrome = await tryChromeImagePrompt(img.file, PROMPT);
      if (chrome) {
        setAlt(chrome);
        setSource('Chrome built-in AI (on this device)');
        return;
      }
      if (!vlmReady) {
        setErr(
          'Chrome built-in AI is not available here. Download SmolVLM below, or use your cloud AI provider.',
        );
        return;
      }
      setAlt(await getOnDevice().describeImage(previewUrl, { prompt: PROMPT }));
      setSource('SmolVLM-256M (on this device)');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'On-device captioning failed.');
    } finally {
      setBusy(false);
    }
  };

  const runCloud = async () => {
    if (!img) return;
    setBusy(true);
    setErr('');
    try {
      const dataUrl = await previewDataUrl(img, 768);
      const stream = getAiClient().chat({
        privacy: privacyForFeature(getAiSettingsStore().get(), 'alt-text'),
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: PROMPT },
              { type: 'image_url', image_url: { url: dataUrl } },
            ],
          },
        ],
      });
      let text = '';
      for await (const delta of stream) {
        text += delta.content;
        setAlt(text.trim());
      }
      setSource(`Cloud AI (${stream.provider ?? 'your settings'})`);
    } catch (e) {
      setErr(
        e instanceof Error
          ? `${e.message}. Vision needs an eligible provider that accepts images and satisfies the selected privacy level.`
          : 'Cloud AI failed.',
      );
    } finally {
      setBusy(false);
    }
  };

  const downloadVlm = async () => {
    setDl(0);
    setErr('');
    try {
      await getOnDevice().download('smolvlm-256m', {
        onProgress: (p) => setDl(Math.round(p.fraction * 100)),
      });
      setVlmReady(true);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Model download failed.');
    } finally {
      setDl(null);
    }
  };

  const copy = async (value: string, label: string) => {
    await navigator.clipboard?.writeText(value);
    setCopied(label);
    setTimeout(() => setCopied(''), 1800);
  };

  return (
    <div className="space-y-6">
      <FileDrop
        compact={Boolean(img)}
        onFiles={(f) => void onFiles(f)}
        label={img ? 'Choose another image' : 'Drop an image to describe'}
        hint="JPG, PNG, WebP, AVIF, GIF or HEIC. Cloud AI sends a copy only when you choose it."
      />
      <ErrorText>{err}</ErrorText>

      {img && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* biome-ignore lint/performance/noImgElement: blob URL preview in a static export */}
          <img
            src={previewUrl}
            alt={alt || img.name}
            className="mx-auto max-h-96 rounded-md border object-contain"
          />
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => void runLocal()} disabled={busy}>
                {busy ? 'Describing...' : 'Describe on this device'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => (consent.granted ? void runCloud() : setAsking(true))}
              >
                Use cloud AI (sends the image)
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">{AI_THIRD_PARTY_NOTICE}</p>
            {!vlmReady && (
              <div className="flex flex-wrap items-center gap-2 rounded-md border p-3 text-sm">
                <span>
                  Offline captions: SmolVLM-256M, {advice.size}. {advice.warning}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void downloadVlm()}
                  disabled={dl !== null}
                >
                  <DownloadIcon className="size-4" aria-hidden="true" />
                  Download
                </Button>
              </div>
            )}
            {dl !== null && <Progress value={dl} aria-label="SmolVLM download progress" />}

            <Field
              id="alt-text"
              label="Alt text"
              hint={source ? `Written by ${source}. Check it before you use it.` : undefined}
            >
              <Textarea id="alt-text" rows={4} value={alt} onChange={(e) => setAlt(e.target.value)} />
            </Field>
            {alt && (
              <div className="flex flex-wrap items-center gap-2">
                <Assist
                  instruction="Shorten this image alt text to at most 12 words. Keep the key subject."
                  value={alt}
                  onFill={setAlt}
                  label="Shorten with AI"
                  feature="alt-text"
                />
                <Button type="button" size="sm" variant="outline" onClick={() => void copy(alt, 'text')}>
                  {copied === 'text' ? (
                    <CheckIcon className="size-4" aria-hidden="true" />
                  ) : (
                    <CopyIcon className="size-4" aria-hidden="true" />
                  )}
                  Copy text
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => void copy(htmlImgSnippet(alt, img.name), 'html')}
                >
                  {copied === 'html' ? (
                    <CheckIcon className="size-4" aria-hidden="true" />
                  ) : (
                    <CopyIcon className="size-4" aria-hidden="true" />
                  )}
                  Copy HTML
                </Button>
                <StatusText>{alt.split(/\s+/).filter(Boolean).length} words</StatusText>
              </div>
            )}
          </div>
        </div>
      )}
      <AiConsentDialog
        open={asking}
        onAccept={() => {
          consent.accept();
          setAsking(false);
          void runCloud();
        }}
        onDecline={() => {
          consent.decline();
          setAsking(false);
        }}
      />
    </div>
  );
}
