import type { Metadata } from 'next';
import Link from 'next/link';
import styles from '../site.module.css';

export const metadata: Metadata = { title: 'Create your invitation' };

/** Placeholder until the editor ships. */
export default function CreatePage() {
  return (
    <main className={styles['page']}>
      <h1 className={styles['title']}>Your invitation is coming soon</h1>
      <p className={styles['lead']}>
        We are putting the finishing touches on the editor. Soon you will enter your names, your
        story and your photos, choose light or dark, and share your invitation with a single link.
      </p>
      <p>
        <Link href="/">← Back to the showcase</Link>
      </p>
    </main>
  );
}
