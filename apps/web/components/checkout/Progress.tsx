'use client';

import { useSay } from '@/components/language/LanguageProvider';
import type { Words } from '@/lib/language';
import { CheckIcon } from '../icons';
import styles from './Checkout.module.css';

const STEPS: readonly Words[] = [
  { en: 'Sign in', ar: 'تسجيل الدخول' },
  { en: 'Payment', ar: 'الدفع' },
  { en: 'Your invitation', ar: 'دعوتك' },
];

/** Where the couple is on the way to their invitation. */
export function Progress({ current }: { readonly current: 0 | 1 | 2 }) {
  const say = useSay();
  return (
    <ol className={styles['progress']} aria-label={say({ en: 'Steps', ar: 'الخطوات' })}>
      {STEPS.map((label, index) => (
        <li
          key={label.en}
          className={styles['progressStep']}
          data-state={index < current ? 'done' : index === current ? 'current' : 'next'}
          {...(index === current ? { 'aria-current': 'step' as const } : {})}
        >
          <span className={styles['progressDot']} aria-hidden="true">
            {index < current ? <CheckIcon /> : index + 1}
          </span>
          <span>{say(label)}</span>
        </li>
      ))}
    </ol>
  );
}
