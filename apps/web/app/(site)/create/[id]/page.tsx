import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Editor } from '@/components/editor/Editor';
import { readDraft } from '@/lib/editor/draft';
import { currentUser, editableInvitation, usesLocalOutbox } from '@/lib/server/request';

export const metadata: Metadata = {
  title: 'Create your invitation',
  robots: { index: false, follow: false },
};

/** The editor for one invitation. Only its owner (or, before sign-in, its creator) may open it. */
export default async function EditInvitationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const access = await editableInvitation(id);
  if (!access) {
    // Signed out (or on another device): sign in, then come straight back here.
    if (!(await currentUser())) redirect(`/account?next=${encodeURIComponent(`/create/${id}`)}`);
    notFound();
  }
  return (
    <Editor
      id={id}
      initial={readDraft(access.invitation.draft)}
      email={access.user?.email ?? null}
      publishedSlug={access.invitation.publishedAt ? access.invitation.slug : null}
      localOutbox={await usesLocalOutbox()}
    />
  );
}
