import Image from 'next/image';
import { DiscordMark } from '@/components/icons';
import { CONTACT } from '@/lib/contact';
import { openingOf, type TemplateId } from '@/lib/showcase-templates';
import styles from './Landing.module.css';

const REASONS = [
  'Help from our team',
  'New designs before anyone else',
  'Share your ideas with us',
  'Tips for your invitation',
] as const;

const SHOWN: readonly TemplateId[] = ['celestial', 'floral', 'andalus'];

/** The way into our Discord, in its own colour so it is known at a glance. */
export function Community() {
  return (
    <section id="community" className={styles['section']} aria-labelledby="community-title">
      <div className={styles['community']}>
        <div className={styles['communityCopy']}>
          <h2 id="community-title" className={styles['title']}>
            <DiscordMark />
            Plan it with us on Discord.
          </h2>
          <ul className={styles['communityReasons']}>
            {REASONS.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          <a
            href={CONTACT.discord}
            className={styles['communityJoin']}
            target="_blank"
            rel="noopener noreferrer"
          >
            <DiscordMark />
            Join our Discord
          </a>
        </div>
        <div className={styles['communityFan']} aria-hidden="true">
          {SHOWN.map((template) => (
            <span key={template}>
              <Image src={openingOf(template)} alt="" fill sizes="180px" />
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
