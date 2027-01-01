import type { RenderContext } from '@everlune/invitation-core';
import type { ReactNode } from 'react';
import type { SignedGuest } from '@/lib/invite/card';
import { coupleNames } from '@/lib/invite/couple-names';
import styles from './GuestSeal.module.css';
import { InkSignature } from './InkSignature';

const COPY = {
  en: {
    seal: 'Signed',
    open: 'View the couple’s signature',
    title: (guest: ReactNode) => <>Signed for {guest}</>,
    text: (couple: ReactNode, date: string) => (
      <>
        {couple} signed this invitation for you on {date}. We checked the digital signature: your
        name and this link are exactly as they were signed.
      </>
    ),
    signature: (couple: string) => `Signature of ${couple}`,
    number: 'Signature no.',
    close: 'Close',
  },
  ar: {
    seal: 'موقّعة',
    open: 'اطّلع على توقيع العروسين',
    title: (guest: ReactNode) => <>دعوة خاصة إلى {guest}</>,
    text: (couple: ReactNode, date: string) => (
      <>
        وقّع {couple} هذه الدعوة باسمك يوم {date}. تحقّقنا من التوقيع الرقمي وتطابق الاسم والرابط مع
        بيانات الدعوة وقت التوقيع.
      </>
    ),
    signature: (couple: string) => `توقيع ${couple}`,
    number: 'رقم التوقيع',
    close: 'إغلاق',
  },
} as const;

const PANEL_ID = 'guest-signature';

/**
 * The seal on a personal invitation, and the couple's signature behind it. A native popover, so
 * guests download no script for it; browsers without popovers do not show the seal.
 */
export function GuestSeal({
  context,
  guest,
}: {
  readonly context: RenderContext;
  readonly guest: SignedGuest;
}) {
  const copy = COPY[context.document.lang];
  const couple = coupleNames(context);
  const date = new Intl.DateTimeFormat(context.locale.intlLocale, {
    dateStyle: 'long',
    timeZone: context.event.timeZone,
  }).format(guest.signedAt);
  return (
    <>
      <button
        type="button"
        className={styles['seal']}
        popoverTarget={PANEL_ID}
        aria-label={copy.open}
        title={copy.open}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M12 2.8 14.4 4.6 17.4 4.6 18.3 7.4 20.7 9.2 19.8 12 20.7 14.8 18.3 16.6 17.4 19.4 14.4 19.4 12 21.2 9.6 19.4 6.6 19.4 5.7 16.6 3.3 14.8 4.2 12 3.3 9.2 5.7 7.4 6.6 4.6 9.6 4.6Z" />
          <path d="m8.6 12.2 2.4 2.4 4.5-5" />
        </svg>
        {copy.seal}
      </button>
      <div
        id={PANEL_ID}
        popover="auto"
        role="dialog"
        aria-labelledby={`${PANEL_ID}-title`}
        className={styles['panel']}
      >
        <h2 id={`${PANEL_ID}-title`} className={styles['title']}>
          {copy.title(<bdi>{guest.name}</bdi>)}
        </h2>
        {guest.ink ? (
          <InkSignature ink={guest.ink} label={copy.signature(couple)} className={styles['ink']} />
        ) : (
          <p className={styles['script']}>{couple}</p>
        )}
        <p className={styles['text']}>{copy.text(<bdi>{couple}</bdi>, date)}</p>
        <p className={styles['number']}>
          {copy.number} <bdi>{guest.number}</bdi>
        </p>
        <button
          type="button"
          className={styles['close']}
          popoverTarget={PANEL_ID}
          popoverTargetAction="hide"
        >
          {copy.close}
        </button>
      </div>
    </>
  );
}
