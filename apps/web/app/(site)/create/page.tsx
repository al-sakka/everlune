import type { Metadata } from 'next';
import Link from 'next/link';
import styles from '@/components/editor/Editor.module.css';
import { RememberLook } from '@/components/editor/RememberLook';
import { Track } from '@/components/Track';
import { readDraft } from '@/lib/editor/draft';
import { coupleNames } from '@/lib/editor/to-invitation';
import { PRICE } from '@/lib/pricing';
import { listInvitations } from '@/lib/server/invitations';
import { getPlatform } from '@/lib/server/platform';
import { currentUser } from '@/lib/server/request';
import { parseLook, templateInfo } from '@/lib/showcase-templates';

export const metadata: Metadata = {
  title: 'Create your invitation',
  description: 'Your names, your story and your photos, in a cinematic wedding invitation.',
};

const NEEDS = [
  {
    title: 'Your names and the day',
    text: 'Date, time and venue, with a map link if you have one.',
  },
  {
    title: 'A few photos',
    text: 'One of you two, a portrait of each, and favourites for the gallery.',
  },
  {
    title: 'Your story',
    text: 'A few lines about how it began, plus a childhood photo of each of you.',
  },
];

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string | string[]; mode?: string | string[] }>;
}) {
  const [{ template, mode }, user] = await Promise.all([searchParams, currentUser()]);
  // Coming from an example: the invitation starts in that design.
  const look = parseLook(template, mode);
  // A paid invitation that is not live yet: offer to continue it.
  const existing = user
    ? (await listInvitations((await getPlatform()).db, user.id)).find((item) => !item.publishedAt)
    : undefined;
  const names = existing ? coupleNames(readDraft(existing.draft)) : '';
  // Signed out, Begin goes to sign-in first; then (or when signed in) to the payment.
  const begin = user ? '/checkout' : '/sign-in?next=/checkout';

  return (
    <div className={styles['studio']}>
      <header className={styles['header']}>
        <Link href="/" className={styles['brand']} aria-label="Everlune home">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
            <path d="M15.5 3.5a8.5 8.5 0 1 0 5 15.4A9.5 9.5 0 0 1 15.5 3.5Z" fill="currentColor" />
          </svg>
          <span className={styles['brandText']}>Everlune</span>
        </Link>
        <span className={styles['headerTitle']} />
        <Link href="/account" className={styles['account']}>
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
          <span className={styles['accountLabel']}>{user ? 'My invitations' : 'Sign in'}</span>
        </Link>
      </header>
      <main className={styles['welcome']}>
        <div className={styles['moon']} aria-hidden="true" />
        <Track step="create" />
        {look && <RememberLook look={look} />}
        <h1 className={styles['welcomeTitle']}>Let’s create your invitation</h1>
        <p className={styles['lead']}>
          Sign in, pay once, then about ten minutes of details. Everything saves as you go, so you
          can stop and come back whenever you like.
        </p>
        <p className={styles['context']}>
          {look ? `${templateInfo(look.template).name}, ${look.mood}` : 'Seven designs'} ·{' '}
          {PRICE.label}
        </p>
        {existing ? (
          <div className={styles['resume']}>
            <p className={styles['hint']}>
              You have an invitation in progress{names ? ` for ${names}` : ''}.
            </p>
            <div className={styles['shareRow']}>
              <Link className={styles['primary']} href={`/create/${existing.id}`}>
                Continue where you left off
              </Link>
              <Link className={styles['secondary']} href={begin} prefetch={false}>
                Start a new one
              </Link>
            </div>
          </div>
        ) : (
          <Link className={styles['primary']} href={begin} prefetch={false}>
            Begin
          </Link>
        )}
        <h2 className={styles['needsTitle']}>What you’ll need</h2>
        <ul className={styles['needs']}>
          {NEEDS.map((need) => (
            <li key={need.title}>
              <span className={styles['needTitle']}>{need.title}</span>
              <span className={styles['needText']}>{need.text}</span>
            </li>
          ))}
        </ul>
        <p className={styles['note']}>
          {PRICE.label} for one invitation. Nothing is shared until you publish, and you can change
          everything afterwards.
        </p>
      </main>
    </div>
  );
}
