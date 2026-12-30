import type { Metadata } from 'next';
import { buildPageMeta } from '@/lib/seo';

export const metadata: Metadata = buildPageMeta({
  title: 'Privacy',
  description:
    'How Oriz Images handles your files: images stay on your device. What AI tools send and where.',
  path: '/privacy/',
});

export default function PrivacyPage() {
  return (
    <article className="max-w-3xl space-y-4">
      <h1 className="text-3xl font-bold">Privacy</h1>
      <p>Last checked: 30 December 2026.</p>
      <h2 className="text-xl font-semibold">Your images stay on your device</h2>
      <p>
        Compress, resize, crop, convert, passport photo, EXIF, background removal, OCR and QR scanning run in
        your browser. Your files are not uploaded to any server.
      </p>
      <h2 className="text-xl font-semibold">On-device models</h2>
      <p>
        Background removal, OCR and offline alt text download model files only after you tap Download.
        Models come from Hugging Face, and OCR language packs come from jsDelivr. The site serves OCR
        worker and core files. Transformers may also download runtime files from jsDelivr. Browser caching
        depends on your settings. After a page reload, tap Download again to prepare a model or language pack;
        it may contact those services even if downloaded before. Your image stays on your device.
      </p>
      <h2 className="text-xl font-semibold">AI tools that use the network</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          The AI image generator sends your prompt to Pollinations (image.pollinations.ai), with the safety
          filter on.
        </li>
        <li>
          Cloud alt text and the AI assist buttons can send your text, or a small copy of the image, to an
          eligible AI service in your Settings. The configured chain may try another service. Some services
          may store or read prompts.
        </li>
        <li>
          Alt text and QR fill require the no-log privacy level because they can carry sensitive details.
          Providers without an explicit no-log classification are excluded; a local Ollama endpoint must
          use a validated loopback hostname or address. This filter cannot independently guarantee a provider's
          handling of data. You can choose the stricter on-device level in Settings.
        </li>
        <li>You agree to this once per device. You can change it any time in Settings.</li>
      </ul>
      <h2 className="text-xl font-semibold">Ads and analytics</h2>
      <p>Ads and analytics are disabled on this site.</p>
      <h2 className="text-xl font-semibold">Third-party notices</h2>
      <p>
        The image tools include <a className="underline" href="/images/wasm/licenses/heic-to-LICENSE.txt">heic-to (LGPL)</a>,{' '}
        <a className="underline" href="/images/wasm/licenses/jsquash-avif-LICENSE.txt">jSquash AVIF</a>,{' '}
        <a className="underline" href="/images/wasm/licenses/zxing-wasm-LICENSE.txt">ZXing WASM</a>,{' '}
        <a className="underline" href="/images/wasm/licenses/tesseract-js-LICENSE.txt">Tesseract.js</a> and{' '}
        <a className="underline" href="/images/wasm/licenses/tesseract-core-LICENSE.txt">Tesseract.js core</a>.
        The <a className="underline" href="/images/wasm/tesseract/worker.min.js.LICENSE.txt">OCR worker notices</a> are also included.
        Model files are downloaded separately from their providers and may have their own terms.
      </p>
    </article>
  );
}
