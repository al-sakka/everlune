import Link from 'next/link';
import { CONTACT } from '@/lib/contact';
import styles from './SiteFooter.module.css';

/** Policies and contacts, at the foot of the homepage and the policies themselves. */
export function SiteFooter({ className }: { readonly className?: string | undefined }) {
  return (
    <footer className={className ? `${styles['footer']} ${className}` : styles['footer']}>
      <nav aria-label="Policies and contact">
        <ul className={styles['links']}>
          <li>
            <Link href="/privacy">Privacy</Link>
          </li>
          <li>
            <Link href="/terms">Terms</Link>
          </li>
          <li>
            <Link href="/refunds">Refunds</Link>
          </li>
          <li>
            <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer">
              WhatsApp
            </a>
          </li>
          <li>
            <a href={CONTACT.email}>Email</a>
          </li>
        </ul>
      </nav>
      <span>© Everlune</span>
    </footer>
  );
}
