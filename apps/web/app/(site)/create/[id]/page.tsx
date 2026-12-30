import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Editor } from '@/components/editor/Editor';
import { EditingClosed } from '@/components/editor/EditingClosed';
import { awaitsPortrait, readDraft } from '@/lib/editor/draft';
import { editingClosed, lockedNames, nameRules, withLockedNames } from '@/lib/editor/edit-rules';
import { getInvitation } from '@/lib/server/invitations';
import { getPlatform } from '@/lib/server/platform';
import { currentUser, editableInvitation } from '@/lib/server/request';

export const metadata: Metadata = {
  title: 'Create your invitation',
  robots: { index: false, follow: false },
};

/**
 * The editor for one invitation: only its owner, only once it is paid for, and only until the
 * wedding day is over.
 */
export default async function EditInvitationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await editableInvitation(id);
  if (!access) {
    // Signed out (or on another device): sign in, then come straight back here.
    const user = await currentUser();
    if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/create/${id}`)}`);
    // Their own invitation, not paid for yet: the payment comes first.
    const invitation = /^[a-z0-9]{8,32}$/.test(id)
      ? await getInvitation((await getPlatform()).db, id)
      : null;
    if (invitation?.ownerId === user.id) redirect('/checkout');
    notFound();
  }
  const { invitation } = access;
  // eslint-disable-next-line react-hooks/purity -- rendered per request, on the server
  const now = Date.now();
  const draft = withLockedNames(readDraft(invitation.draft), lockedNames(invitation, now));
  if (editingClosed(invitation, now)) {
    return <EditingClosed id={id} slug={invitation.slug} draft={draft} />;
  }
  return (
    <Editor
      id={id}
      initial={draft}
      email={access.user.email}
      awaitsPortrait={invitation.publishedAt !== null && awaitsPortrait(draft)}
      publishedSlug={invitation.publishedAt ? invitation.slug : null}
      nameRules={nameRules(invitation, now)}
    />
  );
}
