'use client';

import type { ReactNode } from 'react';
import { CONTACT, GMAIL_COMPOSE } from '@/lib/contact';

/** How long an email app may take to come forward before we decide there is none. */
const NO_APP_MS = 1200;

/**
 * Starts an email to us in the visitor's email app. A computer without one does nothing at all
 * with a `mailto:` link, and nothing tells the page: if it is still in front a moment later, the
 * message opens in Gmail instead. Phones always have an app, or offer one.
 */
export function EmailLink({
  children,
  label,
}: {
  readonly children: ReactNode;
  /** For a link that is only an icon. */
  readonly label?: string;
}) {
  return (
    <a
      href={CONTACT.email}
      aria-label={label}
      onClick={() => {
        if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
        const left = new AbortController();
        const timer = setTimeout(() => {
          left.abort();
          if (document.hasFocus()) window.open(GMAIL_COMPOSE, '_blank', 'noopener');
        }, NO_APP_MS);
        const opened = () => {
          clearTimeout(timer);
          left.abort();
        };
        window.addEventListener('blur', opened, { signal: left.signal });
        window.addEventListener('pagehide', opened, { signal: left.signal });
      }}
    >
      {children}
    </a>
  );
}
