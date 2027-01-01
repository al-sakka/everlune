'use client';

import { useSyncExternalStore } from 'react';
import { useSay } from '@/components/language/LanguageProvider';
import { normalizeCode } from '@/lib/attribution';
import { GUEST_OFFER } from '@/lib/pricing';
import styles from './Landing.module.css';

const noSubscription = () => () => undefined;
const linkCode = () =>
  normalizeCode(new URLSearchParams(window.location.search).get('ref') ?? '') ?? '';

/** For visitors who arrive by a link with a code: what it gives them. */
export function Welcome() {
  const say = useSay();
  const code = useSyncExternalStore(noSubscription, linkCode, () => '');
  if (!code) return null;
  return (
    <p className={styles['welcome']} role="status">
      {code === GUEST_OFFER.code
        ? say({
            en: `Loved the invitation? Guests get ${String(GUEST_OFFER.percent)}% off their own, applied at checkout.`,
            ar: `أعجبتك الدعوة؟ للضيوف خصم ${String(GUEST_OFFER.percent)}% على دعوتهم، يُضاف عند الدفع.`,
          })
        : say({
            en: `We’ll add your code ${code} at checkout.`,
            ar: `سنضيف الكود ${code} عند الدفع.`,
          })}
    </p>
  );
}
