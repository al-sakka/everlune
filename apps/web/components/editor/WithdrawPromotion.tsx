'use client';

import { useActionState, useEffect, useRef } from 'react';
import { withdrawPromotionAction } from '@/app/(site)/create/actions';
import styles from './Editor.module.css';

type State = 'allowed' | 'withdrawn' | 'failed';

/** Stops the use of the invitation in our ads, and says so: the couple must know it worked. */
export function WithdrawPromotion({ id }: { readonly id: string }) {
  const [state, withdraw, pending] = useActionState<State>(async () => {
    try {
      return (await withdrawPromotionAction(id)) ? 'withdrawn' : 'failed';
    } catch {
      return 'failed';
    }
  }, 'allowed');
  const done = useRef<HTMLParagraphElement>(null);
  // The button that had the focus is gone.
  useEffect(() => {
    if (state === 'withdrawn') done.current?.focus();
  }, [state]);

  if (state === 'withdrawn') {
    return (
      <div className={styles['card']}>
        <p ref={done} tabIndex={-1} className={styles['hint']} role="status">
          Done. We no longer have your permission to show your invitation, and we stop using it.
        </p>
      </div>
    );
  }
  return (
    <form className={styles['card']} action={withdraw}>
      <p className={styles['hint']}>
        You allowed Everlune to show your invitation in its ads and social media.
      </p>
      <button type="submit" className={styles['secondary']} disabled={pending}>
        {pending ? 'Stopping…' : 'Stop showing it'}
      </button>
      {state === 'failed' && (
        <p className={styles['error']} role="alert">
          We could not save this. Check your connection and try again.
        </p>
      )}
    </form>
  );
}
