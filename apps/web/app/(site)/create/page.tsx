import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/Brand';
import styles from '@/components/editor/Editor.module.css';
import { RememberLook } from '@/components/editor/RememberLook';
import { SignInLink } from '@/components/checkout/SignInLink';
import { SignedOutToast } from '@/components/SignedOutToast';
import { AccountMenu } from '@/components/AccountMenu';
import { Track } from '@/components/Track';
import { readDraft } from '@/lib/editor/draft';
import { NAME_EDIT_DAYS } from '@/lib/editor/edit-rules';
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
  searchParams: Promise<{
    template?: string | string[];
    mode?: string | string[];
    'signed-out'?: string;
  }>;
}) {
  const [{ template, mode, 'signed-out': signedOut }, user] = await Promise.all([
    searchParams,
    currentUser(),
  ]);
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
        <Brand />
        <span className={styles['headerTitle']} />
        {user ? <AccountMenu /> : <SignInLink />}
      </header>
      <main className={styles['welcome']}>
        <div className={styles['moon']} aria-hidden="true" />
        <Track step="create" />
        {signedOut && !user && <SignedOutToast />}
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
          {PRICE.label} for one invitation. Nothing is shared until you publish. After that, you can
          correct names for {NAME_EDIT_DAYS} days and change the rest until your wedding day.
        </p>
      </main>
    </div>
  );
}
