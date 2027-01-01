import Link from 'next/link';
import { T } from '@/components/language/LanguageProvider';
import styles from '@/components/editor/Editor.module.css';

/** For a visitor who is signed out: only the icon on phones. */
export function SignInLink() {
  return (
    <Link href="/account" className={`${styles['account']} ${styles['accountIcon']}`}>
      <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16">
        <circle cx="10" cy="7" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="M3.5 17c1.2-3 3.6-4.5 6.5-4.5s5.3 1.5 6.5 4.5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <span className={styles['accountLabel']}>
        <T en="Sign in" ar="تسجيل الدخول" />
      </span>
    </Link>
  );
}
