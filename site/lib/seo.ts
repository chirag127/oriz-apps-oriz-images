import {
  type BreadcrumbItem,
  breadcrumbListJsonLd,
  buildMetadata,
  type FaqItem,
  faqPageJsonLd,
  type HowToStepInput,
  howToJsonLd,
  type JsonLdObject,
  type SiteConfig,
  webApplicationJsonLd,
  webSiteJsonLd,
} from '@chirag127/oriz-seo';
import type { Metadata } from 'next';

export const BASE_PATH = '/images';

export const SITE: SiteConfig = {
  name: 'Oriz Images',
  url: 'https://oriz.in/images/',
  tagline: 'Free browser-only image, photo, OCR and QR tools.',
  description:
    'Compress to target KB, resize, crop, convert HEIC/AVIF/WebP, size exam and passport photos, strip EXIF, remove backgrounds, run OCR, write alt text and scan or create QR codes in your browser.',
  locale: 'en_IN',
  defaultOgImage: 'favicon.svg',
  icons: {
    icon: [{ url: `${BASE_PATH}/favicon.svg`, type: 'image/svg+xml' }],
  },
  manifest: `${BASE_PATH}/manifest.webmanifest`,
};

export function siteAbsoluteUrl(routePath: string): string {
  const clean = routePath.replace(/^\/+/, '');
  return new URL(clean, SITE.url).href;
}

export function buildPageMeta(input: {
  readonly title: string;
  readonly description: string;
  readonly path: string;
  readonly noindex?: boolean;
}): Metadata {
  const clean = input.path === '/' ? '' : input.path.replace(/^\/+/, '');
  return buildMetadata({
    site: SITE,
    page: {
      title: input.title,
      description: input.description,
      path: clean,
      noindex: input.noindex,
    },
  });
}

export function buildToolJsonLd(params: {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly howToTitle: string;
  readonly steps: readonly { readonly title: string; readonly text: string }[];
  readonly faqs: readonly FaqItem[];
  readonly crumbs: readonly BreadcrumbItem[];
}): readonly JsonLdObject[] {
  const url = siteAbsoluteUrl(params.path);
  const steps: HowToStepInput[] = params.steps.map((s) => ({ name: s.title, text: s.text }));
  return [
    webApplicationJsonLd({
      name: `${params.name} — ${SITE.name}`,
      description: params.description,
      url,
      applicationCategory: 'MultimediaApplication',
      operatingSystem: 'Any (Web Browser)',
      browserRequirements: 'Requires JavaScript.',
    }),
    howToJsonLd({
      name: params.howToTitle,
      description: params.description,
      url,
      tools: [`${params.name} by Oriz`],
      steps,
    }),
    faqPageJsonLd(params.faqs),
    breadcrumbListJsonLd(params.crumbs, SITE.url),
  ];
}

export function buildHomeJsonLd(
  tools: readonly { readonly name: string; readonly path: string }[],
): readonly JsonLdObject[] {
  return [
    webSiteJsonLd({
      name: SITE.name,
      url: SITE.url,
      description: SITE.description,
      inLanguage: 'en-IN',
    }),
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Oriz Images tools',
      itemListElement: tools.map((tool, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: tool.name,
        url: siteAbsoluteUrl(tool.path),
      })),
    },
  ];
}
