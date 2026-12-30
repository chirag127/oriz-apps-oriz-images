import { JsonLd } from '@chirag127/oriz-seo';
import { ArrowRightIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { IMAGE_GROUPS, IMAGE_TOOLS, toolHref } from '@/lib/registry';
import { buildHomeJsonLd, buildPageMeta } from '@/lib/seo';

export const metadata: Metadata = buildPageMeta({
  title: 'Free image tools in your browser',
  description:
    'Compress images to a target KB, resize, crop, convert HEIC and AVIF, size exam and passport photos, strip EXIF, remove backgrounds, run OCR, write alt text and make or scan QR codes. Optional cloud AI sends data to a provider.',
  path: '/',
});

export default function HomePage() {
  const jsonLd = buildHomeJsonLd(IMAGE_TOOLS.map((t) => ({ name: t.name, path: toolHref(t.slug) })));
  return (
    <>
      {jsonLd.map((node) => (
        <JsonLd key={String(node['@type'])} data={node} />
      ))}
      <section className="space-y-3 py-4">
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          Free image tools in your browser
        </h1>
        <p className="max-w-2xl text-lg text-muted-foreground">
          {IMAGE_TOOLS.length} tools for photos, exam forms, OCR and QR codes. Image processing runs on your
          device; optional cloud AI sends a copy to an eligible provider. No watermark.
        </p>
      </section>
      {IMAGE_GROUPS.map((group) => (
        <section key={group.id} aria-labelledby={`group-${group.id}`} className="mt-8 space-y-3">
          <h2 id={`group-${group.id}`} className="text-xl font-semibold">
            {group.title}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {IMAGE_TOOLS.filter((t) => t.group === group.id).map((tool) => (
              <li key={tool.slug}>
                <Link
                  href={toolHref(tool.slug)}
                  className="group flex h-full flex-col gap-1 rounded-xl border bg-card p-4 shadow-xs transition-colors hover:bg-muted"
                >
                  <span className="flex items-center justify-between font-semibold">
                    {tool.shortName}
                    <ArrowRightIcon
                      className="size-4 text-muted-foreground transition-transform motion-reduce:transition-none group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                  <span className="text-sm text-muted-foreground">{tool.tagline}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
