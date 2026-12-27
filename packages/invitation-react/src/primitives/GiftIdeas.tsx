import { type RenderContext, translate } from '@everlune/invitation-core';
import { GiftButton } from '../client/GiftButton';

export interface GiftIdeasProps {
  readonly context: RenderContext;
  /** The template's own button style. */
  readonly className?: string | undefined;
  /** Without a reply button, this is the scene's main action. */
  readonly main?: boolean | undefined;
}

/** The button that opens gift ideas, or nothing when the couple does not offer them. */
export function GiftIdeas({ context, className, main }: GiftIdeasProps) {
  if (context.giftsUrl === undefined) return null;
  const { partner1, partner2 } = context.couple;
  return (
    <GiftButton
      endpoint={context.giftsUrl}
      locale={context.locale.code}
      label={translate(context.messages, 'gifts.action')}
      names={{ partner1: partner1.name, partner2: partner2.name }}
      className={className}
      main={main}
    />
  );
}
