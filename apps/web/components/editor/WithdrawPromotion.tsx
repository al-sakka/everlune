'use client';

import { useActionState, useEffect, useRef } from 'react';
import { withdrawPromotionAction } from '@/app/(site)/create/actions';
import { useSay } from '@/components/language/LanguageProvider';
import styles from './Editor.module.css';

type State = 'allowed' | 'withdrawn' | 'failed';

/** Stops the use of the invitation in our ads, and says so: the couple must know it worked. */
export function WithdrawPromotion({ id }: { readonly id: string }) {
  const say = useSay();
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
          {say({
            en: 'Done. We no longer have your permission to show your invitation, and we stop using it.',
            ar: 'تم. لم يعد لدينا إذنك لعرض دعوتك، وسنتوقف عن استخدامها.',
          })}
        </p>
      </div>
    );
  }
  return (
    <form className={styles['card']} action={withdraw}>
      <p className={styles['hint']}>
        {say({
          en: 'You allowed Everlune to show your invitation in its ads and social media.',
          ar: 'سمحت لـ Everlune بعرض دعوتك في إعلاناتها وعلى وسائل التواصل.',
        })}
      </p>
      <button type="submit" className={styles['secondary']} disabled={pending}>
        {pending
          ? say({ en: 'Stopping…', ar: 'جارٍ الإيقاف…' })
          : say({ en: 'Stop showing it', ar: 'أوقف عرضها' })}
      </button>
      {state === 'failed' && (
        <p className={styles['error']} role="alert">
          {say({
            en: 'We could not save this. Check your connection and try again.',
            ar: 'تعذّر الحفظ. تحقق من اتصالك ثم حاول مرة أخرى.',
          })}
        </p>
      )}
    </form>
  );
}
