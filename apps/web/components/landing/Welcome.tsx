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
            en: `Here as a guest? Enjoy ${String(GUEST_OFFER.percent)}% off your own invitation at checkout.`,
            ar: `هل وصلتك دعوة زفاف من Everlune؟ ستحصل على خصم ${String(GUEST_OFFER.percent)}% على دعوتك عند الدفع.`,
          })
        : say({
            en: `We’ll add your code ${code} at checkout.`,
            ar: `سنضيف رمز الخصم ${code} تلقائيًا عند الدفع.`,
          })}
    </p>
  );
}
