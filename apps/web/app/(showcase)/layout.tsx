import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { siteUrl } from '@/lib/env';
import { fontVariables } from '@/lib/fonts';
import '../globals.css';
import '../brand.css';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: 'Everlune · Cinematic wedding invitations', template: '%s · Everlune' },
  description:
    'Wedding invitations that unfold like a film as your guests scroll. Your names, your story, your photos.',
  // The picture is opengraph-image.jpg, beside this file.
  openGraph: { type: 'website', siteName: 'Everlune' },
  twitter: { card: 'summary_large_image' },
};

/**
 * The homepage showcase is an English invitation; its background is set per template.
 * `suppressHydrationWarning`: a template's opening script marks <html> before hydration.
 * `data-showcase`: template examples play their opening on every load, and its
 * scroll cue makes room for the examples' floating call to action.
 */
export default function ShowcaseLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={fontVariables}
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      data-showcase=""
    >
      {/* Extensions such as Grammarly add attributes to <body> before React hydrates. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
