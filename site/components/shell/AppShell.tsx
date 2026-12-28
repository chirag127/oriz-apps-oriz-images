'use client';

import { AdsProvider } from '@chirag127/ads';
import type { SiteFooterProps, SiteNav } from '@chirag127/layout';
import { OrizPageFrame } from '@chirag127/oriz-shell/react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

interface AppShellProps {
  readonly nav: SiteNav;
  readonly footer: Omit<SiteFooterProps, 'linkComponent'>;
  readonly brandIcon: ReactNode;
  readonly children: ReactNode;
}

/** Client wrapper around the oriz-kit shell: passes the current path and next/link (which adds /images). */
export function AppShell({ nav, footer, brandIcon, children }: AppShellProps) {
  const pathname = usePathname() ?? '/';
  return (
    <AdsProvider
      enabled={process.env.NEXT_PUBLIC_ADS_ENABLED}
      client={process.env.NEXT_PUBLIC_ADSENSE_CLIENT}
    >
      <div className="oriz-shell">
        <OrizPageFrame
          header={{ name: 'Oriz Images', homeHref: '/', brandIcon, search: false }}
          sidebar={{ label: nav.label, items: [...(nav.items ?? []), ...(nav.bottomItems ?? [])].map(i => ({ label: i.title, href: i.href })), groups: nav.groups?.map(g => ({ label: g.title, collapsible: true, open: g.defaultOpen, items: g.items.map(i => ({ label: i.title, href: i.href })) })) }}
          currentPath={pathname}
          linkComponent={Link}
          footer={{ name: footer.brandName ?? 'Oriz Images', blurb: footer.tagline ?? '', columns: footer.columns?.map(c => ({ title: c.title, items: c.items.map(i => ({ label: i.title, href: i.href })) })), bottom: footer.bottom }}
        >
          {children}
        </OrizPageFrame>
      </div>
    </AdsProvider>
  );
}
