import Link from 'next/link';
import styles from '@/components/editor/Editor.module.css';

/** The studio's top bar for the sign-in and payment pages. */
export function StudioHeader({ children }: { readonly children?: React.ReactNode }) {
  return (
    <header className={styles['header']}>
      <Link href="/" className={styles['brand']} aria-label="Everlune home">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
          <path d="M15.5 3.5a8.5 8.5 0 1 0 5 15.4A9.5 9.5 0 0 1 15.5 3.5Z" fill="currentColor" />
        </svg>
        <span className={styles['brandText']}>Everlune</span>
      </Link>
      <span className={styles['headerTitle']} />
      {children}
    </header>
  );
}
