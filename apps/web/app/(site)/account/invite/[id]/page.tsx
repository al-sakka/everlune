import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { LanguageSwitch } from '@/components/language/LanguageSwitch';
import { T } from '@/components/language/LanguageProvider';
import { AccountMenu } from '@/components/AccountMenu';
import { Brand } from '@/components/Brand';
import styles from '@/components/editor/Editor.module.css';
import { InviteStudio } from '@/components/invite/InviteStudio';
import { loadInvitation, reportInvitationError } from '@/lib/pipeline';
import { cardSource, getInk, listGuestInvitations } from '@/lib/server/guest-invitations';
import { titled } from '@/lib/server/language';
import { getPlatform } from '@/lib/server/platform';
import { currentUser, editableInvitation } from '@/lib/server/request';

export const generateMetadata = titled(
  { en: 'Personal invitations', ar: 'دعوات باسم كل ضيف' },
  {
    robots: { index: false, follow: false },
  },
);

/** The couple names a guest and gets a signed link and a photo to send them (owner only). */
export default async function InvitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await currentUser())) redirect(`/sign-in?next=/account/invite/${id}`);
  const access = await editableInvitation(id);
  if (!access) notFound();
  const { slug, publishedAt } = access.invitation;
  // Personal invitations open the published one: there is nothing to send before that.
  if (!slug || !publishedAt) redirect(`/create/${id}`);

  const { db } = await getPlatform();
  const [result, ink, guests] = await Promise.all([
    loadInvitation(slug),
    getInk(db, id),
    listGuestInvitations(db, id),
  ]);
  if (!result.ok) {
    reportInvitationError(result.error, { slug, page: 'invite' });
    throw new Error('Invitation unavailable');
  }
  const { context } = result.value;

  return (
    <div className={styles['studio']}>
      <header className={styles['header']} data-glide="header">
        <Brand />
        <span className={styles['headerTitle']} />
        <LanguageSwitch glide />
        <AccountMenu />
      </header>
      <InviteStudio
        invitationId={id}
        slug={slug}
        language={context.document.lang}
        source={await cardSource(context, ink)}
        timeZone={context.event.timeZone}
        guests={guests}
        invitationLink={
          <Link className={styles['textButton']} href={`/i/${slug}`} target="_blank">
            <T en="Open the invitation everyone can use" ar="افتح الدعوة المشتركة لجميع الضيوف" />
          </Link>
        }
      />
    </div>
  );
}
