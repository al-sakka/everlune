import {
  translateParts,
  type AnyMessageKey,
  type MessageValues,
  type RenderContext,
} from '@everlune/invitation-core';
import { Fragment } from 'react';

export interface MessageProps {
  readonly context: RenderContext;
  readonly id: AnyMessageKey;
  readonly values?: MessageValues | undefined;
}

/**
 * Renders a localised message. Interpolated values (names, venues — usually user content)
 * are wrapped in <bdi> so an English name inside an Arabic sentence, or vice versa, cannot
 * reorder the surrounding text.
 */
export function Message({ context, id, values }: MessageProps) {
  return (
    <>
      {translateParts(context.messages, id, values).map((part, index) =>
        part.kind === 'value' ? (
          <bdi key={index}>{part.text}</bdi>
        ) : (
          <Fragment key={index}>{part.text}</Fragment>
        ),
      )}
    </>
  );
}
