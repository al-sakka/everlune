import type { RenderContext } from '@everlune/invitation-core';
import type { ReactNode } from 'react';
import { fontVariables } from '@/lib/fonts';
import '../app/globals.css';

interface InvitationDocumentProps {
  /** Prepared context, or undefined when the invitation could not be prepared. */
  readonly context: RenderContext | undefined;
  readonly children: ReactNode;
}

/**
 * Root <html> for invitation pages. Language and direction come from the invitation itself,
 * so assistive technology, hyphenation, form controls and scrollbars all follow the locale.
 * The page background matches the theme to avoid white flashes during overscroll.
 */
export function InvitationDocument({ context, children }: InvitationDocumentProps) {
  const lang = context?.document.lang ?? 'en';
  const dir = context?.document.dir ?? 'ltr';
  const background = context?.theme.tokens.colors.background;
  return (
    <html
      // The opening script (an envelope, a gate, a shell…) marks <html> before hydration.
      suppressHydrationWarning
      data-scroll-behavior="smooth"
      lang={lang}
      dir={dir}
      className={fontVariables}
      style={background ? { backgroundColor: background } : undefined}
    >
      {/* Extensions such as Grammarly add attributes to <body> before React hydrates. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
