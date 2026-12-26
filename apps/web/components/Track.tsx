'use client';

import { useEffect } from 'react';
import { arrivalFrom, CODE_COOKIE, type FunnelStep, SOURCE_COOKIE } from '@/lib/attribution';

const DAYS_30 = 30 * 24 * 60 * 60;

const setCookie = (name: string, value: string) => {
  const secure = window.location.protocol === 'https:' ? '; secure' : '';
  document.cookie = `${name}=${value}; path=/; max-age=${String(DAYS_30)}; samesite=lax${secure}`;
};

/** Counted once per browser session; without session storage, once per page view. */
const firstTime = (step: FunnelStep) => {
  const key = `everlune:step:${step}`;
  try {
    if (sessionStorage.getItem(key)) return false;
    sessionStorage.setItem(key, '1');
  } catch {
    // Storage is blocked: count it.
  }
  return true;
};

/** Remembers where the visitor came from and counts this step (lib/attribution.ts). */
export function Track({ step }: { readonly step: FunnelStep }) {
  useEffect(() => {
    const { search, host } = window.location;
    const { source, code, explicit } = arrivalFrom(search, document.referrer, host);
    if (source && (explicit || !document.cookie.includes(`${SOURCE_COOKIE}=`))) {
      setCookie(SOURCE_COOKIE, source);
    }
    if (code) setCookie(CODE_COOKIE, code);
    if (!firstTime(step)) return;
    fetch('/api/track', { method: 'POST', body: step, keepalive: true }).catch(() => undefined);
  }, [step]);
  return null;
}
