'use client';

import { useSyncExternalStore } from 'react';
import { openingScript } from './opening-script';

const neverChanges = () => () => undefined;

/**
 * Renders `openingScript` into the server HTML, where it runs before first paint. It is left
 * out of client renders: scripts created by React on the client never run (and React warns),
 * and on client-side navigations the `Opening` island makes the same decision itself.
 */
export function OpeningGate({ storageKey }: { readonly storageKey: string }) {
  const hydrated = useSyncExternalStore(
    neverChanges,
    () => true,
    () => false,
  );
  if (hydrated) return null;
  return <script dangerouslySetInnerHTML={{ __html: openingScript(storageKey) }} />;
}
