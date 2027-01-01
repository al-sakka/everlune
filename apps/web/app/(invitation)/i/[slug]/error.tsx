'use client';

import styles from './status.module.css';

/**
 * Generic failure page for invitations that exist but cannot be rendered (e.g. invalid data).
 * Bilingual because the invitation's locale is unknown at this point. Never shows error details.
 */
export default function InvitationError() {
  return (
    <main className={styles['status']}>
      <h1 className={styles['title']}>This invitation is temporarily unavailable</h1>
      <p lang="ar" dir="rtl" className={styles['title']}>
        الدعوة غير متاحة حاليًا
      </p>
      <p className={styles['text']}>Please try again later or contact the couple.</p>
      <p lang="ar" dir="rtl" className={styles['text']}>
        حاول بعد قليل أو تواصل مع العروسين.
      </p>
    </main>
  );
}
