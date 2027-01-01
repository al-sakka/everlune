import Link from 'next/link';
import { T } from '@/components/language/LanguageProvider';
import type { Words } from '@/lib/language';
import styles from './StatusPage.module.css';

/** In place of a page of the studio that is missing or broke, in the visitor's language. */
export function StatusPage({ title, text }: { readonly title: Words; readonly text: Words }) {
  return (
    <main className={styles['page']}>
      <h1 className={styles['title']}>
        <T {...title} />
      </h1>
      <p className={styles['text']}>
        <T {...text} />
      </p>
      <Link className={styles['link']} href="/account" prefetch={false}>
        <T en="My invitations" ar="دعواتي" />
      </Link>
    </main>
  );
}
