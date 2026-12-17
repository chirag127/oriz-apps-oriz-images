// Server component: builds the sidebar from the tool registry at build time.
import type { NavGroup, SiteNav } from '@chirag127/layout';
import type { ReactNode } from 'react';
import { IMAGE_GROUPS, IMAGE_TOOLS, toolHref } from '@/lib/registry';
import { AppShell } from './AppShell';

const groups: NavGroup[] = IMAGE_GROUPS.map((group) => ({
  title: group.title,
  defaultOpen: true,
  items: IMAGE_TOOLS.filter((tool) => tool.group === group.id).map((tool) => ({
    title: tool.shortName,
    href: toolHref(tool.slug),
  })),
}));

const NAV: SiteNav = {
  label: 'Image tools',
  items: [{ title: 'All image tools', href: '/' }],
  groups,
  bottomItems: [{ title: 'Privacy', href: '/privacy/' }],
};

const BRAND_ICON = (
  <span
    className="grid size-7 place-items-center rounded-md bg-primary text-[10px] font-bold text-primary-foreground"
    aria-hidden="true"
  >
    IMG
  </span>
);

export function SiteShell({ children }: { readonly children: ReactNode }) {
  const year = new Date().getFullYear();
  return (
    <AppShell
      nav={NAV}
      brandIcon={BRAND_ICON}
      footer={{
        brandName: 'Oriz Images',
        tagline: 'Free image, photo, OCR and QR tools that run in your browser. Files stay on your device.',
        columns: [
          {
            title: 'Popular tools',
            items: [
              { title: 'Compress to KB', href: '/compress/' },
              { title: 'Passport & exam photo', href: '/passport-photo/' },
              { title: 'HEIC to JPG', href: '/convert/' },
              { title: 'QR generator', href: '/qr/' },
            ],
          },
          {
            title: 'More',
            items: [
              { title: 'Privacy policy', href: '/privacy/' },
              { title: 'Oriz home', href: 'https://oriz.in/' },
              { title: 'Source code (AGPL-3.0-or-later)', href: 'https://github.com/chirag127/oriz-images' },
            ],
          },
        ],
        bottom: `© ${year} Oriz by Chirag Singhal. Powered by pica, jSquash, heic-to, Tesseract.js, transformers.js, uqr and ZXing.`,
      }}
    >
      {children}
    </AppShell>
  );
}
