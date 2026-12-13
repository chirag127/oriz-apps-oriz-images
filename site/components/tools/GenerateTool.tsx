'use client';

import { AiConsentDialog, useAiConsent } from '@chirag127/ai-settings';
import { DownloadIcon, ShuffleIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Assist } from '@/components/ai/Assist';
import { ErrorText, Field, NumberField } from '@/components/tool/controls';
import { Button } from '@/components/ui/button';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { downloadBlob } from '@/lib/browser-image';
import { formatFileSize } from '@/lib/image-math';
import { IMAGE_SIZES, imageErrorMessage, MAX_PROMPT_CHARS, pollinationsImageUrl } from '@/lib/pollinations';

export function GenerateTool() {
  const consent = useAiConsent();
  const [asking, setAsking] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [sizeId, setSizeId] = useState('square');
  const [seed, setSeed] = useState(42);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [url]);

  const generate = async () => {
    setBusy(true);
    setErr('');
    try {
      const size = IMAGE_SIZES.find((s) => s.id === sizeId) ?? { w: 768, h: 768 };
      const res = await fetch(pollinationsImageUrl({ prompt, width: size.w, height: size.h, seed }));
      if (!res.ok) throw new Error(imageErrorMessage(res.status));
      const out = await res.blob();
      if (!out.type.startsWith('image/')) throw new Error('The image service did not return an image.');
      setBlob(out);
      setUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(out);
      });
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Image generation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Field
          id="gen-prompt"
          label="Describe the image"
          hint={`${prompt.length} / ${MAX_PROMPT_CHARS} characters. Sent to Pollinations with the safety filter on. No personal data.`}
        >
          <Textarea
            id="gen-prompt"
            rows={4}
            maxLength={MAX_PROMPT_CHARS}
            value={prompt}
            placeholder="A watercolor of a tea stall in the Himalayas at sunrise"
            onChange={(e) => setPrompt(e.target.value)}
          />
        </Field>
        <Assist
          instruction="Rewrite this image idea as one vivid, safe image-generation prompt under 60 words. Add style, lighting and composition."
          value={prompt}
          onFill={setPrompt}
          label="Improve prompt with AI"
          feature="image-prompt"
          disabled={!prompt.trim()}
        />
      </div>

      <div className="grid gap-4 rounded-lg border bg-muted/30 p-4 sm:grid-cols-3 sm:items-end">
        <Field id="gen-size" label="Size">
          <NativeSelect
            id="gen-size"
            className="w-full"
            value={sizeId}
            onChange={(e) => setSizeId(e.target.value)}
          >
            {IMAGE_SIZES.map((s) => (
              <NativeSelectOption key={s.id} value={s.id}>
                {s.label} ({s.w}×{s.h})
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
        <div className="flex items-end gap-2">
          <NumberField
            id="gen-seed"
            label="Seed"
            value={seed}
            min={0}
            onChange={(v) => setSeed(Math.max(0, v || 0))}
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Random seed"
            onClick={() => setSeed(Math.floor(Math.random() * 1_000_000))}
          >
            <ShuffleIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>
        <Button
          type="button"
          disabled={busy || !prompt.trim()}
          onClick={() => (consent.granted ? void generate() : setAsking(true))}
        >
          {busy ? 'Generating (up to 30 s)...' : 'Generate image'}
        </Button>
      </div>
      <ErrorText>{err}</ErrorText>

      {url && blob && (
        <div className="space-y-3">
          {/* biome-ignore lint/performance/noImgElement: generated blob URL */}
          <img src={url} alt={prompt} className="mx-auto max-h-[32rem] rounded-md border object-contain" />
          <div className="flex justify-center">
            <Button
              type="button"
              variant="secondary"
              onClick={() => downloadBlob(blob, `oriz-ai-image-${seed}.jpg`)}
            >
              <DownloadIcon className="size-4" aria-hidden="true" />
              Download ({formatFileSize(blob.size)})
            </Button>
          </div>
          <p className="text-center text-xs text-muted-foreground">
            AI-generated image. Check it before you publish it.
          </p>
        </div>
      )}
      <AiConsentDialog
        open={asking}
        onAccept={() => {
          consent.accept();
          setAsking(false);
          void generate();
        }}
        onDecline={() => {
          consent.decline();
          setAsking(false);
        }}
      />
    </div>
  );
}
