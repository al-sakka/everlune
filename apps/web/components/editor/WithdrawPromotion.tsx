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
            en: 'Permission withdrawn. We’ll stop using your invitation in our ads and social media.',
            ar: 'سحبت موافقتك. سنتوقّف عن استخدام دعوتك في إعلاناتنا وصفحاتنا.',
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
          ar: 'وافقت على عرض دعوتك في إعلانات Everlune وصفحاتها على مواقع التواصل الاجتماعي.',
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
            ar: 'تعذّر حفظ التغيير. تحقّق من اتصالك وحاول مجددًا.',
          })}
        </p>
      )}
    </form>
  );
}
