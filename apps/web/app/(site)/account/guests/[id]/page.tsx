import { notFound, redirect } from 'next/navigation';
import { GuestBoard } from '@/components/guests/GuestBoard';
import { LanguageSwitch } from '@/components/language/LanguageSwitch';
import { AccountMenu } from '@/components/AccountMenu';
import { Brand } from '@/components/Brand';
import styles from '@/components/editor/Editor.module.css';
import { dialCodeFor } from '@/lib/editor/draft';
import { currentDraft } from '@/lib/editor/edit-rules';
import { coupleNames } from '@/lib/editor/to-invitation';
import { dateFormat, inBoth } from '@/lib/language';
import { titled } from '@/lib/server/language';
import { getPlatform } from '@/lib/server/platform';
import { currentUser, editableInvitation } from '@/lib/server/request';
import { listReplies } from '@/lib/server/rsvps';

export const generateMetadata = titled(
  { en: 'Guest list', ar: 'قائمة الضيوف' },
  {
    robots: { index: false, follow: false },
  },
);

const dateLabel = (date: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date)
    ? inBoth((language) =>
        dateFormat(language, { dateStyle: 'full', timeZone: 'UTC' }).format(
          new Date(`${date}T00:00:00Z`),
        ),
      )
    : null;

/** Who is coming: the replies guests sent from the invitation's RSVP form (owner only). */
export default async function GuestsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await currentUser())) redirect(`/sign-in?next=/account/guests/${id}`);
  const access = await editableInvitation(id);
  if (!access) notFound();
  const { invitation } = access;
  // eslint-disable-next-line react-hooks/purity -- rendered per request, on the server
  const draft = currentDraft(invitation, Date.now());
  const replies = await listReplies((await getPlatform()).db, id);

  return (
    <div className={styles['studio']}>
      <header className={styles['header']} data-glide="header">
        <Brand />
        <span className={styles['headerTitle']} />
        <LanguageSwitch glide />
        <AccountMenu />
      </header>
      <GuestBoard
        invitationId={id}
        names={coupleNames(draft)}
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
