import type { RenderContext } from '@everlune/invitation-core';
import { GiftIdeas } from '@everlune/invitation-react';
import { InvitationCredit } from './InvitationCredit';

/**
 * Templates show gift ideas on their last scene, with the reply button and the farewell. An
 * invitation with neither has no such scene, so the button goes along the bottom edge.
 */
const needsGiftButton = (context: RenderContext): boolean =>
  context.giftsUrl !== undefined &&
  !context.sections.some((section) => section.type === 'rsvp' || section.type === 'closing');

/** Whether the site adds anything to this invitation's last scene. */
export const hasFooter = (context: RenderContext): boolean =>
  context.credit || needsGiftButton(context);

/** What the site adds along the bottom of the invitation's last scene. */
export function InvitationFooter({ context }: { readonly context: RenderContext }) {
  return (
    <>
      {needsGiftButton(context) && <GiftIdeas context={context} />}
      {context.credit && <InvitationCredit context={context} />}
    </>
  );
}
