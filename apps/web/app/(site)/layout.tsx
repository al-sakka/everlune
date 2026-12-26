import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fontVariables } from '@/lib/fonts';
import '../globals.css';
import '../brand.css';
import styles from './site.module.css';

export const metadata: Metadata = {
  title: { default: 'Everlune', template: '%s · Everlune' },
  description: 'Beautiful, fast wedding invitations in Arabic and English.',
};

export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" dir="ltr" className={fontVariables} data-scroll-behavior="smooth">
      {/* Extensions such as Grammarly add attributes to <body> before React hydrates. */}
      <body className={styles['body']} suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
