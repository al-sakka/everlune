import { type ResolvedSectionOf, type RenderContext, translate } from '@everlune/invitation-core';
import { GiftIdeas, RsvpForm, rsvpLabels } from '@everlune/invitation-react';
import { externalLinkProps } from './links';

export interface RsvpActionProps {
  readonly context: RenderContext;
  readonly rsvp: ResolvedSectionOf<'rsvp'>;
  /** The template's button style, for the form's trigger and for links alike. */
  readonly className?: string | undefined;
  /** The template's second button style, for gift ideas. */
  readonly giftClassName?: string | undefined;
}

/**
 * The RSVP call to action: the built-in reply form (a button that opens it) or, for older
 * invitations, a link to reply elsewhere (WhatsApp, a call, an email or a website). Beneath it, the
 * button for gift ideas when the couple offers them.
 */
export function RsvpAction({ context, rsvp, className, giftClassName }: RsvpActionProps) {
  const { action } = rsvp;
  const reply =
    action.kind === 'form' ? (
      <RsvpForm
        action={action}
        labels={rsvpLabels(context)}
        deadline={
          rsvp.deadline
            ? translate(context.messages, 'rsvp.deadline', { date: rsvp.deadline.label })
            : undefined
        }
        buttonClassName={className}
      />
    ) : (
      <a className={className} href={action.href} {...externalLinkProps(action.href)}>
        {action.label}
      </a>
    );
  return (
    <>
      {reply}
      <GiftIdeas context={context} className={giftClassName} />
    </>
  );
}
