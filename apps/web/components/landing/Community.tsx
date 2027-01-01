'use client';

import Image from 'next/image';
import { DiscordMark } from '@/components/icons';
import { useLanguage, useSay } from '@/components/language/LanguageProvider';
import { CONTACT } from '@/lib/contact';
import type { Words } from '@/lib/language';
import { openingOf, type TemplateId } from '@/lib/showcase-templates';
import styles from './Landing.module.css';

const REASONS: readonly Words[] = [
  { en: 'Help from our team', ar: 'مساعدة من فريقنا' },
  { en: 'New designs before anyone else', ar: 'التصاميم الجديدة قبل الجميع' },
  { en: 'Share your ideas with us', ar: 'شاركنا أفكارك' },
  { en: 'Tips for your invitation', ar: 'نصائح لدعوتك' },
];

const SHOWN: readonly TemplateId[] = ['celestial', 'floral', 'andalus'];

/** The way into our Discord, in its own colour so it is known at a glance. */
export function Community() {
  const say = useSay();
  const language = useLanguage();
  return (
    <section id="community" className={styles['section']} aria-labelledby="community-title">
      <div className={styles['community']}>
        <div className={styles['communityCopy']}>
          <h2 id="community-title" className={styles['title']}>
            <DiscordMark />
            {say({ en: 'Plan it with us on Discord.', ar: 'خطّط لها معنا على ديسكورد.' })}
          </h2>
          <ul className={styles['communityReasons']}>
            {REASONS.map((reason) => (
              <li key={reason.en}>{say(reason)}</li>
            ))}
          </ul>
          <a
            href={CONTACT.discord}
            className={styles['communityJoin']}
            target="_blank"
            rel="noopener noreferrer"
          >
            <DiscordMark />
            {say({ en: 'Join our Discord', ar: 'انضم إلينا على ديسكورد' })}
          </a>
        </div>
        <div className={styles['communityFan']} aria-hidden="true">
          {SHOWN.map((template) => (
            <span key={template}>
              <Image src={openingOf(template, language)} alt="" fill sizes="180px" />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
