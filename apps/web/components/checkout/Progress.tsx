import { CheckIcon } from '../icons';
import styles from './Checkout.module.css';

const STEPS = ['Sign in', 'Payment', 'Your invitation'] as const;

/** Where the couple is on the way to their invitation. */
export function Progress({ current }: { readonly current: 0 | 1 | 2 }) {
  return (
    <ol className={styles['progress']} aria-label="Steps">
      {STEPS.map((label, index) => (
        <li
          key={label}
          className={styles['progressStep']}
          data-state={index < current ? 'done' : index === current ? 'current' : 'next'}
          {...(index === current ? { 'aria-current': 'step' as const } : {})}
        >
          <span className={styles['progressDot']} aria-hidden="true">
            {index < current ? <CheckIcon /> : index + 1}
          </span>
          <span>{label}</span>
        </li>
      ))}
    </ol>
  );
}
