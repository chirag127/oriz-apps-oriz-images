'use client';

import { AI_THIRD_PARTY_NOTICE } from '@chirag127/oz-ai';
import { DownloadIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { renderSVG } from 'uqr';
import { Assist } from '@/components/ai/Assist';
import { ErrorText, Field } from '@/components/tool/controls';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { blobToDataUrl, canvasToBlob, context2d, createCanvas, downloadBlob } from '@/lib/browser-image';
import {
  encodePayload,
  PAYLOAD_TYPES,
  type PayloadType,
  parseQrAiIntent,
  QR_AI_INSTRUCTION,
  type QrFields,
} from '@/lib/qr-payload';
import { hexContrastRatio } from '@/lib/smart-tags';

type Ecc = 'L' | 'M' | 'Q' | 'H';

const DEFAULTS: Record<PayloadType, QrFields> = {
  url: { url: '' },
  text: { text: '' },
  wifi: { ssid: '', password: '', encryption: 'WPA', hidden: false },
  vcard: { firstName: '', lastName: '', org: '', title: '', phone: '', email: '', url: '', address: '' },
  upi: { pa: '', pn: '', am: '', tn: '' },
  email: { to: '', subject: '', body: '' },
  sms: { to: '', body: '' },
};

const FIELDS: Record<
  PayloadType,
  readonly { key: string; label: string; type?: string; textarea?: boolean; placeholder?: string }[]
> = {
  url: [{ key: 'url', label: 'Website address', placeholder: 'oriz.in' }],
  text: [{ key: 'text', label: 'Text', textarea: true }],
  wifi: [
    { key: 'ssid', label: 'Network name (SSID)' },
    { key: 'password', label: 'Password' },
  ],
  vcard: [
    { key: 'firstName', label: 'First name' },
    { key: 'lastName', label: 'Last name' },
    { key: 'org', label: 'Organization' },
    { key: 'title', label: 'Job title' },
    { key: 'phone', label: 'Phone', type: 'tel' },
    { key: 'email', label: 'Email', type: 'email' },
    { key: 'url', label: 'Website' },
    { key: 'address', label: 'Address' },
  ],
  upi: [
    { key: 'pa', label: 'UPI ID (VPA)', placeholder: 'name@bank' },
    { key: 'pn', label: 'Payee name' },
    { key: 'am', label: 'Amount in rupees (optional)', type: 'number' },
    { key: 'tn', label: 'Note' },
  ],
  email: [
    { key: 'to', label: 'To', type: 'email' },
    { key: 'subject', label: 'Subject' },
    { key: 'body', label: 'Body', textarea: true },
  ],
  sms: [
    { key: 'to', label: 'Phone', type: 'tel' },
    { key: 'body', label: 'Message', textarea: true },
  ],
};

async function svgToCanvas(svg: string, size: number): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = createCanvas(size, size);
    const ctx = context2d(canvas);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, 0, 0, size, size);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function QrTool() {
  const [type, setType] = useState<PayloadType>('url');
  const [all, setAll] = useState<Record<PayloadType, QrFields>>(() => structuredClone(DEFAULTS));
  const [fg, setFg] = useState('#0a0a0a');
  const [bg, setBg] = useState('#ffffff');
  const [ecc, setEcc] = useState<Ecc>('M');
  const [logo, setLogo] = useState<string | null>(null);
  const [aiPrompt, setAiPrompt] = useState('');
  const [err, setErr] = useState('');

  const fields = all[type];
  const set = (k: string, v: string | boolean) => setAll((p) => ({ ...p, [type]: { ...p[type], [k]: v } }));
  const payload = useMemo(() => encodePayload(type, fields), [type, fields]);
  const contrast = hexContrastRatio(fg, bg);

  const svg = useMemo(() => {
    if (!payload) return '';
    try {
      const base = renderSVG(payload, {
        ecc: logo ? 'H' : ecc,
        border: 2,
        pixelSize: 10,
        blackColor: fg,
        whiteColor: bg,
      });
      if (!logo) return base;
      const sizeMatch = /viewBox="0 0 (\d+) (\d+)"/.exec(base) ?? /width="(\d+)"/.exec(base);
      const total = Number(sizeMatch?.[1] ?? 0);
      if (!total) return base;
      const box = Math.round(total * 0.22);
      const at = Math.round((total - box) / 2);
      const pad = Math.round(box * 0.1);
      const overlay = `<rect x="${at - pad}" y="${at - pad}" width="${box + pad * 2}" height="${box + pad * 2}" fill="${bg}"/><image href="${logo}" x="${at}" y="${at}" width="${box}" height="${box}"/>`;
      return base.replace('</svg>', `${overlay}</svg>`);
    } catch (e) {
      return `error:${e instanceof Error ? e.message : 'too much data'}`;
    }
  }, [payload, ecc, fg, bg, logo]);

  useEffect(() => {
    setErr(svg.startsWith('error:') ? `Could not build the QR code: ${svg.slice(6)}` : '');
  }, [svg]);

  const ready = Boolean(svg) && !svg.startsWith('error:');
  const svgDataUrl = ready ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : '';

  const downloadPng = async () => {
    const canvas = await svgToCanvas(svg, 1024);
    downloadBlob(await canvasToBlob(canvas, 'png', 100), `oriz-qr-${type}.png`);
  };

  const onLogo = async (file: File | undefined) => {
    if (!file) return;
    setLogo(await blobToDataUrl(file));
  };

  const applyAi = (text: string) => {
    const intent = parseQrAiIntent(text);
    if (!intent) return;
    setType(intent.type);
    setAll((p) => ({ ...p, [intent.type]: { ...DEFAULTS[intent.type], ...intent.fields } }));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-5">
        <div className="space-y-2 rounded-lg border bg-muted/30 p-4">
          <Field id="qr-ai" label="Describe it (optional)" hint={AI_THIRD_PARTY_NOTICE}>
            <Input
              id="qr-ai"
              value={aiPrompt}
              placeholder="Wi-Fi for guests named CafeNet, password chai1234"
              onChange={(e) => setAiPrompt(e.target.value)}
            />
          </Field>
          <Assist
            instruction={QR_AI_INSTRUCTION}
            value={aiPrompt}
            onFill={applyAi}
            label="Fill with AI"
            feature="qr-fill"
            disabled={!aiPrompt.trim()}
          />
        </div>

        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="sr-only">QR type</legend>
          {PAYLOAD_TYPES.map((t) => (
            <Button
              key={t.id}
              type="button"
              size="sm"
              variant={type === t.id ? 'default' : 'outline'}
              aria-pressed={type === t.id}
              onClick={() => setType(t.id)}
            >
              {t.label}
            </Button>
          ))}
        </fieldset>

        <div className="grid gap-3 sm:grid-cols-2">
          {FIELDS[type].map((f) => (
            <Field
              key={f.key}
              id={`qr-${f.key}`}
              label={f.label}
              className={f.textarea ? 'sm:col-span-2' : undefined}
            >
              {f.textarea ? (
                <Textarea
                  id={`qr-${f.key}`}
                  value={typeof fields[f.key] === 'string' ? (fields[f.key] as string) : ''}
                  onChange={(e) => set(f.key, e.target.value)}
                />
              ) : (
                <Input
                  id={`qr-${f.key}`}
                  type={f.type ?? 'text'}
                  placeholder={f.placeholder}
                  value={typeof fields[f.key] === 'string' ? (fields[f.key] as string) : ''}
                  onChange={(e) => set(f.key, e.target.value)}
                />
              )}
            </Field>
          ))}
          {type === 'wifi' && (
            <>
              <Field id="qr-enc" label="Security">
                <NativeSelect
                  id="qr-enc"
                  className="w-full"
                  value={String(fields.encryption ?? 'WPA')}
                  onChange={(e) => set('encryption', e.target.value)}
                >
                  <NativeSelectOption value="WPA">WPA / WPA2 / WPA3</NativeSelectOption>
                  <NativeSelectOption value="WEP">WEP</NativeSelectOption>
                  <NativeSelectOption value="nopass">No password</NativeSelectOption>
                </NativeSelect>
              </Field>
              <label className="inline-flex items-center gap-2 self-end text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={fields.hidden === true}
                  onChange={(e) => set('hidden', e.target.checked)}
                />
                Hidden network
              </label>
            </>
          )}
        </div>

        <fieldset className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2">
          <legend className="px-1 text-sm font-medium">Style</legend>
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="color"
              value={fg}
              onChange={(e) => setFg(e.target.value)}
              className="h-8 w-10 rounded border p-0.5"
            />
            Ink color
          </label>
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="color"
              value={bg}
              onChange={(e) => setBg(e.target.value)}
              className="h-8 w-10 rounded border p-0.5"
            />
            Paper color
          </label>
          <Field
            id="qr-ecc"
            label="Error correction"
            hint={logo ? 'A logo forces the highest level (H).' : undefined}
          >
            <NativeSelect
              id="qr-ecc"
              className="w-full"
              value={ecc}
              onChange={(e) => setEcc(e.target.value as Ecc)}
            >
              <NativeSelectOption value="L">Low (7%)</NativeSelectOption>
              <NativeSelectOption value="M">Medium (15%)</NativeSelectOption>
              <NativeSelectOption value="Q">High (25%)</NativeSelectOption>
              <NativeSelectOption value="H">Highest (30%)</NativeSelectOption>
            </NativeSelect>
          </Field>
          <div className="grid gap-1.5">
            <label htmlFor="qr-logo" className="text-sm font-medium">
              Center logo (optional)
            </label>
            <div className="flex gap-2">
              <input
                id="qr-logo"
                type="file"
                accept="image/*"
                className="text-sm file:mr-2 file:rounded-md file:border file:bg-background file:px-2 file:py-1"
                onChange={(e) => void onLogo(e.target.files?.[0])}
              />
              {logo && (
                <Button type="button" size="sm" variant="ghost" onClick={() => setLogo(null)}>
                  Remove
                </Button>
              )}
            </div>
          </div>
          <p
            className={`text-xs sm:col-span-2 ${contrast < 4.5 ? 'text-destructive' : 'text-muted-foreground'}`}
          >
            Contrast {contrast}:1.{' '}
            {contrast < 4.5
              ? 'Too low: some phones may not scan it. Aim for 4.5:1 or more.'
              : 'Good for scanning.'}
          </p>
        </fieldset>
      </div>

      <div className="space-y-4">
        <div
          className="mx-auto grid aspect-square w-full max-w-sm place-items-center rounded-lg border bg-muted/30 p-4"
          data-testid="qr-preview"
        >
          {ready ? (
            // biome-ignore lint/performance/noImgElement: locally generated SVG data URL
            <img src={svgDataUrl} alt="Generated QR code" className="h-auto w-full" />
          ) : (
            <p className="text-center text-sm text-muted-foreground">
              Fill in a field. The QR code appears here.
            </p>
          )}
        </div>
        <ErrorText>{err}</ErrorText>
        <div className="flex flex-wrap justify-center gap-2">
          <Button type="button" disabled={!ready} onClick={() => void downloadPng()}>
            <DownloadIcon className="size-4" aria-hidden="true" />
            Download PNG
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!ready}
            onClick={() => downloadBlob(new Blob([svg], { type: 'image/svg+xml' }), `oriz-qr-${type}.svg`)}
          >
            <DownloadIcon className="size-4" aria-hidden="true" />
            Download SVG
          </Button>
        </div>
        {payload && (
          <details className="rounded-md border p-3 text-sm">
            <summary className="cursor-pointer font-medium">Encoded data</summary>
            <pre className="mt-2 font-mono text-xs break-all whitespace-pre-wrap" data-testid="qr-payload">
              {payload}
            </pre>
          </details>
        )}
      </div>
    </div>
  );
}
