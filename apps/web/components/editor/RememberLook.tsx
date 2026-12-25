'use client';

import { useEffect } from 'react';
import { LOOK_COOKIE, type Look } from '@/lib/showcase-templates';

const DAY = 24 * 60 * 60;

/** Keeps the chosen example through sign-in and payment, so the invitation starts in it. */
export function RememberLook({ look }: { readonly look: Look }) {
  const value = `${look.template}.${look.mood}`;
  useEffect(() => {
    document.cookie = `${LOOK_COOKIE}=${value}; path=/; max-age=${String(7 * DAY)}; samesite=lax`;
  }, [value]);
  return null;
}
