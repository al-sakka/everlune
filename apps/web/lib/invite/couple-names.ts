import { type RenderContext, translate } from '@everlune/invitation-core';

/** "Layla & Omar", joined as the invitation's language does. */
export const coupleNames = ({ messages, couple }: RenderContext): string =>
  translate(messages, 'couple.names', {
    partner1: couple.partner1.name,
    partner2: couple.partner2.name,
  });
