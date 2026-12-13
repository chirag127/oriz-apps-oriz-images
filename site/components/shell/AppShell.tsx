'use client';

import { AdsProvider } from '@chirag127/ads';
import { SiteShell as KitShell, type SiteFooterProps, type SiteNav } from '@chirag127/layout';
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
        <KitShell
          brand={{ name: 'Oriz Images', href: '/', icon: brandIcon }}
          nav={nav}
          currentPath={pathname}
          linkComponent={Link}
          footer={footer}
          search={false}
          mainClassName="block"
        >
          {children}
        </KitShell>
      </div>
    </AdsProvider>
  );
}
