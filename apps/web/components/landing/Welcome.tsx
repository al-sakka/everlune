'use client';

import { useSyncExternalStore } from 'react';
import { normalizeCode } from '@/lib/attribution';
import { GUEST_OFFER } from '@/lib/pricing';
import styles from './Landing.module.css';

const noSubscription = () => () => undefined;
const linkCode = () =>
  normalizeCode(new URLSearchParams(window.location.search).get('ref') ?? '') ?? '';

/** For visitors who arrive by a link with a code: what it gives them. */
export function Welcome() {
  const code = useSyncExternalStore(noSubscription, linkCode, () => '');
  if (!code) return null;
  return (
    <p className={styles['welcome']} role="status">
      {code === GUEST_OFFER.code
        ? `Loved the invitation? Guests get ${String(GUEST_OFFER.percent)}% off their own, applied at checkout.`
        : `We’ll add your code ${code} at checkout.`}
    </p>
  );
}
