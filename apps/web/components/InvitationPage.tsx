import { isNotFoundError, type RenderContext } from '@everlune/invitation-core';
import { InvitationView } from '@everlune/invitation-react';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import type { GuestInvitation } from '@/lib/invite/card';
import { loadInvitation, reportInvitationError } from '@/lib/pipeline';
import { hasFooter, InvitationFooter } from './InvitationFooter';

/** The invitation at a link; for one guest when it is their personal one. */
export async function InvitationPage({
  slug,
  guest,
  seal,
}: {
  readonly slug: string;
  readonly guest?: GuestInvitation;
  /** What a personal invitation shows over the scenes. Passed in, so the general page never
   * loads its styles. */
  readonly seal?: (context: RenderContext) => ReactNode;
}) {
  const result = await loadInvitation(slug);
  if (!result.ok) {
    if (isNotFoundError(result.error)) notFound();
    reportInvitationError(result.error, { slug });
    // Rendered by error.tsx with generic copy; details stay in server logs.
    throw new Error('Invitation unavailable');
  }
  const { template } = result.value;
  // The opening plays once per invitation: a personal one greets its guest even on a phone that
  // has already opened the general link.
  const context = guest
    ? { ...result.value.context, invitationId: `${slug}/${guest.code}` }
    : result.value.context;
  return (
    <InvitationView
      context={context}
      template={template}
      footer={hasFooter(context) ? <InvitationFooter context={context} /> : null}
      guest={guest?.name}
      overlay={seal?.(context)}
    />
  );
}
