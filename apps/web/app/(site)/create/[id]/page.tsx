import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Editor } from '@/components/editor/Editor';
import { awaitsPortrait, readDraft } from '@/lib/editor/draft';
import { getInvitation } from '@/lib/server/invitations';
import { getPlatform } from '@/lib/server/platform';
import { currentUser, editableInvitation } from '@/lib/server/request';

export const metadata: Metadata = {
  title: 'Create your invitation',
  robots: { index: false, follow: false },
};

/** The editor for one invitation: only its owner, and only once it is paid for. */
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
  const draft = readDraft(access.invitation.draft);
  return (
    <Editor
      id={id}
      initial={draft}
      email={access.user.email}
      awaitsPortrait={access.invitation.publishedAt !== null && awaitsPortrait(draft)}
      publishedSlug={access.invitation.publishedAt ? access.invitation.slug : null}
    />
  );
}
