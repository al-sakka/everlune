import { SAMPLES } from '@everlune/fixtures';
import Link from 'next/link';
import { T } from '@/components/language/LanguageProvider';
import { titled } from '@/lib/server/language';
import { previewEnabled } from '@/lib/preview';
import styles from '../site.module.css';

const title = { en: 'Sample invitations', ar: 'نماذج دعوات الزفاف' };

export const generateMetadata = titled(title);

export default function SamplesPage() {
  return (
    <main className={styles['page']}>
      <h1 className={styles['title']}>Everlune</h1>
      <p className={styles['lead']}>
        <T
          en="Open a sample to see the invitation as a guest, from the first screen to the wedding details."
          ar="افتح أي نموذج لتجربة الدعوة كما يراها ضيوفك، من لحظة فتحها حتى تفاصيل الحفل."
        />
      </p>
      <h2 className={styles['sectionTitle']}>
        <T {...title} />
      </h2>
      <ul className={styles['cards']}>
        {SAMPLES.map((sample) => (
          <li key={sample.id} className={styles['card']}>
            <h3>
              <T en={sample.label} ar={sample.labelAr} />
            </h3>
            <p>
              <T en={sample.description} ar={sample.descriptionAr} />
            </p>
            <div className={styles['links']}>
              <Link href={`/i/${sample.invitation.id}`} prefetch={false}>
                <T en="Open invitation" ar="افتح الدعوة" />
              </Link>
            </div>
          </li>
        ))}
      </ul>
      {previewEnabled && (
        <p>
          <Link href="/preview">
            <T en="Open the template preview tool →" ar="افتح أداة معاينة التصاميم" />
          </Link>
        </p>
      )}
    </main>
  );
}
