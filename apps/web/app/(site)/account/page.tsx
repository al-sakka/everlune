import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import styles from '@/components/editor/Editor.module.css';
import { signOutAction } from '@/app/(site)/create/actions';
import { readDraft } from '@/lib/editor/draft';
import { coupleNames } from '@/lib/editor/to-invitation';
import { listInvitations } from '@/lib/server/invitations';
import { totalsByInvitation } from '@/lib/server/rsvps';
import { getPlatform } from '@/lib/server/platform';
import { currentUser } from '@/lib/server/request';

export const metadata: Metadata = {
  title: 'My invitations',
  robots: { index: false, follow: false },
};

const formatDate = (date: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Date to be set';
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
};

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect('/sign-in?next=/account');
  const { db } = await getPlatform();
  const [invitations, totals] = await Promise.all([
    listInvitations(db, user.id),
    totalsByInvitation(db, user.id),
  ]);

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
        <form action={signOutAction}>
          <button type="submit" className={styles['account']}>
            Sign out
          </button>
        </form>
      </header>
      <main className={styles['welcome']}>
        <p className={styles['eyebrow']}>{user.name ?? user.email}</p>
        <h1 className={styles['welcomeTitle']}>My invitations</h1>
        {invitations.length === 0 ? (
          <p className={styles['lead']}>You have no invitations yet.</p>
        ) : (
          <ul className={styles['invitationList']}>
            {invitations.map((invitation) => {
              const draft = readDraft(invitation.draft);
              const replies = totals.get(invitation.id);
              return (
                <li key={invitation.id} className={styles['invitationItem']}>
                  <div>
                    <p className={styles['invitationNames']}>
                      {coupleNames(draft) || 'Untitled invitation'}
                    </p>
                    <p className={styles['hint']}>
                      {formatDate(draft.event.date)} ·{' '}
                      {invitation.publishedAt ? (
                        <span className={styles['live']}>Live</span>
                      ) : (
                        'Draft'
                      )}
                      {replies && (
                        <>
                          {' · '}
                          {replies.coming} {replies.coming === 1 ? 'guest' : 'guests'} coming
                        </>
                      )}
                    </p>
                  </div>
                  <div className={styles['shareRow']}>
                    {invitation.publishedAt && invitation.slug && (
                      <Link
                        className={styles['secondary']}
                        href={`/i/${invitation.slug}`}
                        target="_blank"
                      >
                        Open
                      </Link>
                    )}
                    {invitation.publishedAt && (
                      <Link
                        className={styles['secondary']}
                        href={`/account/guests/${invitation.id}`}
                      >
                        Guests
                      </Link>
                    )}
                    <Link className={styles['primary']} href={`/create/${invitation.id}`}>
                      Edit
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Link className={styles['secondary']} href="/checkout" prefetch={false}>
          Create a new invitation
        </Link>
      </main>
    </div>
  );
}
