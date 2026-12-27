import Link from 'next/link';
import styles from '@/components/editor/Editor.module.css';

/** The studio header's way to the customer's invitations: only the icon on phones. */
export function AccountLink({
  label = 'My invitations',
  title,
}: {
  readonly label?: string;
  readonly title?: string;
}) {
  return (
    <Link
      href="/account"
      className={`${styles['account']} ${styles['accountIcon']}`}
      title={title ?? label}
    >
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
      <span className={styles['accountLabel']}>{label}</span>
    </Link>
  );
}
