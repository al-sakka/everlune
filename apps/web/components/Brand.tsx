import Link from 'next/link';
import styles from './Brand.module.css';

/** The logo, in every page's header: the crescent of the browser tab icon, and the name. */
export function Brand() {
  return (
    <Link href="/" className={styles['brand']} aria-label="Everlune home">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20">
        <path d="M15.5 3.5a8.5 8.5 0 1 0 5 15.4A9.5 9.5 0 0 1 15.5 3.5Z" fill="currentColor" />
      </svg>
      Everlune
    </Link>
  );
}
