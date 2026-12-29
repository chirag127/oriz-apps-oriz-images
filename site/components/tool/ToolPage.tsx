// Server component: the static frame of every tool page (h1, how-to, FAQ, related tools, JSON-LD).
import { AdSlot } from '@chirag127/oriz-ads';
import { JsonLd } from '@chirag127/oriz-seo';
import { ArrowRightIcon, ShieldCheckIcon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Breadcrumbs } from '@/components/shell/Breadcrumbs';
import { getImageTool, getRelatedImageTools, type ImageToolSlug, toolHref } from '@/lib/registry';
import { buildPageMeta, buildToolJsonLd } from '@/lib/seo';

export function toolMetadata(slug: ImageToolSlug): Metadata {
  const tool = getImageTool(slug);
  return buildPageMeta({
    title: `${tool.name}: free, online, no upload`,
    description: tool.description,
    path: toolHref(slug),
  });
}

export function ToolPage({ slug, children }: { readonly slug: ImageToolSlug; readonly children: ReactNode }) {
  const tool = getImageTool(slug);
  const path = toolHref(slug);
  const related = getRelatedImageTools(slug);
  const crumbs = [
    { label: 'Oriz', href: 'https://oriz.in/' },
    { label: 'Image tools', href: '/' },
    { label: tool.shortName, href: path },
  ];
  const jsonLd = buildToolJsonLd({
    name: tool.name,
    description: tool.description,
    path,
    howToTitle: tool.howToTitle,
    steps: tool.steps,
    faqs: tool.faqs,
    crumbs: [
      { name: 'Oriz', url: 'https://oriz.in/' },
      { name: 'Image tools', url: './' },
      { name: tool.shortName, url: path.slice(1) },
    ],
  });

  return (
    <>
      {jsonLd.map((node) => (
        <JsonLd key={String(node['@type'])} data={node} />
      ))}
      <Breadcrumbs items={crumbs} />
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{tool.name}</h1>
        <p className="text-lg text-muted-foreground">{tool.tagline}</p>
        <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <ShieldCheckIcon className="size-4" aria-hidden="true" />
          {tool.group === 'ai' && slug === 'generate'
            ? 'Your prompt goes to Pollinations. Do not enter personal data.'
            : 'Runs in your browser. Your images are not uploaded.'}
        </p>
      </div>

      <section
        aria-label={`${tool.shortName} tool`}
        className="mt-6 rounded-xl border bg-card p-4 shadow-xs sm:p-6"
      >
        {children}
      </section>

      {!tool.noAds && <AdSlot slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOOL ?? ''} className="mt-10" />}

      <section aria-labelledby="how-to" className="mt-12 space-y-4">
        <h2 id="how-to" className="text-2xl font-semibold">
          {tool.howToTitle}
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {tool.steps.map((step, index) => (
            <li key={step.title} className="rounded-lg border p-4">
              <p className="text-sm font-medium text-muted-foreground">Step {index + 1}</p>
              <h3 className="mt-1 font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="faq" className="mt-12 space-y-4">
        <h2 id="faq" className="text-2xl font-semibold">
          Frequently asked questions
        </h2>
        <div className="divide-y rounded-lg border">
          {tool.faqs.map((faq) => (
            <details key={faq.question} className="group p-4">
              <summary className="cursor-pointer list-none font-medium [&::-webkit-details-marker]:hidden">
                <span className="flex items-center justify-between gap-4">
                  {faq.question}
                  <span
                    aria-hidden="true"
                    className="text-muted-foreground transition-transform motion-reduce:transition-none group-open:rotate-45"
                  >
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-3 text-sm text-muted-foreground">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section aria-labelledby="related" className="mt-12 space-y-4">
        <h2 id="related" className="text-2xl font-semibold">
          Related image tools
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2">
          {related.map((item) => (
            <li key={item.slug}>
              <Link
                href={toolHref(item.slug)}
                className="group flex h-full flex-col gap-1 rounded-lg border p-4 transition-colors hover:bg-muted"
              >
                <span className="flex items-center justify-between font-semibold">
                  {item.shortName}
                  <ArrowRightIcon
                    className="size-4 text-muted-foreground transition-transform motion-reduce:transition-none group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
                <span className="text-sm text-muted-foreground">{item.tagline}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
