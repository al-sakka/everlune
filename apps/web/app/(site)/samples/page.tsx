import { SAMPLES } from '@everlune/fixtures';
import Link from 'next/link';
import { previewEnabled } from '@/lib/preview';
import styles from '../site.module.css';

export const metadata = { title: 'Sample invitations' };

export default function SamplesPage() {
  return (
    <main lang="en" dir="ltr" className={styles['page']}>
      <h1 className={styles['title']}>Everlune</h1>
      <p className={styles['lead']}>
        Invitation rendering engine — foundation milestone. These sample invitations are served
        through the public invitation route exactly as guests will receive them.
      </p>
      <h2 className={styles['sectionTitle']}>Sample invitations</h2>
      <ul className={styles['cards']}>
        {SAMPLES.map((sample) => (
          <li key={sample.id} className={styles['card']}>
            <h3>{sample.label}</h3>
            <p>{sample.description}</p>
            <div className={styles['links']}>
              <Link href={`/i/${sample.invitation.id}`} prefetch={false}>
                Open invitation
              </Link>
            </div>
          </li>
        ))}
      </ul>
      {previewEnabled && (
        <p>
          <Link href="/preview">Open the template preview tool →</Link>
        </p>
      )}
    </main>
  );
}
