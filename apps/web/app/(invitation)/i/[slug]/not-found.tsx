import styles from './status.module.css';

export default function InvitationNotFound() {
  return (
    <main className={styles['status']}>
      <h1 className={styles['title']}>We couldn’t find this invitation</h1>
      <p lang="ar" dir="rtl" className={styles['title']}>
        تعذّر العثور على الدعوة
      </p>
      <p className={styles['text']}>Please check the link you received.</p>
      <p lang="ar" dir="rtl" className={styles['text']}>
        تحقّق من الرابط الذي وصلك.
      </p>
    </main>
  );
}
