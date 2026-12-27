import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { AccountLink } from '@/components/checkout/AccountLink';
import { GuestBoard } from '@/components/guests/GuestBoard';
import { SignOut } from '@/components/SignOut';
import styles from '@/components/editor/Editor.module.css';
import { dialCodeFor, readDraft } from '@/lib/editor/draft';
import { coupleNames } from '@/lib/editor/to-invitation';
import { getPlatform } from '@/lib/server/platform';
import { currentUser, editableInvitation } from '@/lib/server/request';
import { listReplies } from '@/lib/server/rsvps';

export const metadata: Metadata = {
  title: 'Guest list',
  robots: { index: false, follow: false },
};

const dateLabel = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeZone: 'UTC' }).format(
        new Date(`${date}T00:00:00Z`),
      )
    : '';

/** Who is coming: the replies guests sent from the invitation's RSVP form (owner only). */
export default async function GuestsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await currentUser())) redirect(`/sign-in?next=/account/guests/${id}`);
  const access = await editableInvitation(id);
  if (!access) notFound();
  const { invitation } = access;
  const draft = readDraft(invitation.draft);
  const replies = await listReplies((await getPlatform()).db, id);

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
        <AccountLink />
        <SignOut
          buttonClassName={`${styles['account']} ${styles['accountIcon']}`}
          labelClassName={styles['accountLabel']}
        />
      </header>
      <GuestBoard
        invitationId={id}
        names={coupleNames(draft) || 'Your wedding'}
        date={dateLabel(draft.event.date)}
        link={invitation.publishedAt && invitation.slug ? `/i/${invitation.slug}` : null}
        collecting={draft.rsvp.method === 'form'}
        dialCode={dialCodeFor(draft.event.timeZone)}
        replies={replies.map((reply) => ({
          id: reply.id,
          name: reply.name,
          attending: reply.attending,
          guests: reply.guests,
          phone: reply.phone,
          note: reply.note,
          updatedAt: reply.updatedAt,
        }))}
      />
    </div>
  );
}
