import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '@/components/Brand';
import styles from '@/components/editor/Editor.module.css';
import { AccountMenu } from '@/components/AccountMenu';
import { SignInSettings } from '@/components/SignInSettings';
import { currentDraft, editingClosed } from '@/lib/editor/edit-rules';
import { coupleNames } from '@/lib/editor/to-invitation';
import { listTransfers, mayApprove } from '@/lib/server/instapay';
import { listInvitations } from '@/lib/server/invitations';
import { totalsByInvitation } from '@/lib/server/rsvps';
import { getPlatform } from '@/lib/server/platform';
import { currentUser, thisDeviceUntil } from '@/lib/server/request';

export const metadata: Metadata = {
  title: 'My invitations',
  robots: { index: false, follow: false },
};

const formatDay = (day: Date) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(day);

const formatDate = (date: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return 'Date to be set';
  return formatDay(new Date(`${date}T00:00:00Z`));
};

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect('/sign-in?next=/account');
  const { db } = await getPlatform();
  const [invitations, totals, remembered, transfers] = await Promise.all([
    listInvitations(db, user.id),
    totalsByInvitation(db, user.id),
    thisDeviceUntil(db, user.id),
    mayApprove(user) ? listTransfers(db) : null,
  ]);

  // eslint-disable-next-line react-hooks/purity -- rendered per request, on the server
  const now = Date.now();

  return (
    <div className={styles['studio']}>
      <header className={styles['header']}>
        <Brand />
        <span className={styles['headerTitle']} />
        <AccountMenu signOutOnly />
      </header>
      <main className={styles['welcome']}>
        <h1 className={styles['welcomeTitle']}>My invitations</h1>
        <p className={styles['context']}>{user.name ?? user.email}</p>
        {invitations.length === 0 ? (
          <p className={styles['lead']}>You have no invitations yet.</p>
        ) : (
          <ul className={styles['invitationList']}>
            {invitations.map((invitation) => {
              const draft = currentDraft(invitation, now);
              const closed = editingClosed(invitation, now);
              const replies = totals.get(invitation.id);
              const names = coupleNames(draft) || 'Untitled invitation';
              const live = invitation.publishedAt !== null && invitation.slug !== null;
              return (
                <li key={invitation.id} className={styles['invitationItem']}>
                  <div className={styles['invitationHead']}>
                    <div>
                      <p className={styles['invitationNames']}>{names}</p>
                      <p className={styles['invitationMeta']}>
                        <span className={styles['status']} data-live={live ? '' : undefined}>
                          {live ? 'Live' : 'Draft'}
                        </span>
                        <span>{formatDate(draft.event.date)}</span>
                        {replies && (
                          <span>
                            {replies.coming} {replies.coming === 1 ? 'guest' : 'guests'} coming
                          </span>
                        )}
                      </p>
                    </div>
                    {/* One link on every card; it says so when editing is closed. */}
                    <Link
                      className={styles['edit']}
                      data-closed={closed ? '' : undefined}
                      href={`/create/${invitation.id}`}
                      aria-label={`${closed ? 'Editing closed' : 'Edit'}: ${names}`}
                    >
                      {closed ? 'Editing closed' : 'Edit'}
                    </Link>
                  </div>
                  {live && (
                    <div className={styles['invitationActions']}>
                      <Link className={styles['primary']} href={`/account/invite/${invitation.id}`}>
                        Invite by name
                      </Link>
                      <Link
                        className={styles['secondary']}
                        href={`/account/guests/${invitation.id}`}
                      >
                        Guests
                      </Link>
                      <Link
                        className={styles['secondary']}
                        href={`/i/${invitation.slug}`}
                        target="_blank"
                      >
                        Open
                      </Link>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <Link className={styles['secondary']} href="/checkout" prefetch={false}>
          Create a new invitation
        </Link>
        {transfers && (
          <Link className={styles['secondary']} href="/account/payments" prefetch={false}>
            InstaPay payments ({transfers.waiting.length} to check)
          </Link>
        )}
        <SignInSettings {...(remembered ? { until: formatDay(new Date(remembered)) } : {})} />
      </main>
    </div>
  );
}
