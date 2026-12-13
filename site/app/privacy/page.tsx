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
      <p>Last checked: 11 December 2026.</p>
      <h2 className="text-xl font-semibold">Your images stay on your device</h2>
      <p>
        Compress, resize, crop, convert, passport photo, EXIF, background removal, OCR and QR scanning run in
        your browser. Your files are not uploaded to any server.
      </p>
      <h2 className="text-xl font-semibold">On-device models</h2>
      <p>
        Background removal, OCR and offline alt text download a model only after you tap Download. The model
        files come from the Hugging Face CDN or this site and stay in your browser cache.
      </p>
      <h2 className="text-xl font-semibold">AI tools that use the network</h2>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          The AI image generator sends your prompt to Pollinations (image.pollinations.ai), with the safety
          filter on.
        </li>
        <li>
          Cloud alt text and the AI assist buttons send your text, or a small copy of the image, to the AI
          service you pick in Settings. Some services may store or read prompts.
        </li>
        <li>
          Alt text and the QR fill button never use services that may log prompts (gpt4free, GrexLabs, AI
          Horde), because they can carry your photo, Wi-Fi password or payment details. You can make any AI
          feature stricter, for example on this device only, in Settings.
        </li>
        <li>You agree to this once per device. You can change it any time in Settings.</li>
      </ul>
      <h2 className="text-xl font-semibold">Ads and analytics</h2>
      <p>
        Ads may show below the tools, never on AI output screens. Ads never load on Data Saver or 2G.
        Analytics that set cookies load only after you accept them.
      </p>
    </article>
  );
}
