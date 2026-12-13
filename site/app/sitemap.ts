import type { MetadataRoute } from 'next';
import { IMAGE_TOOLS, toolHref } from '@/lib/registry';
import { siteAbsoluteUrl } from '@/lib/seo';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  const paths = ['/', ...IMAGE_TOOLS.map((t) => toolHref(t.slug)), '/privacy/'];
  return paths.map((path) => ({ url: siteAbsoluteUrl(path), lastModified }));
}
