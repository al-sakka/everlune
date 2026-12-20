import { translateParts, type RenderContext } from '@everlune/invitation-core';

export interface CoupleNamesProps {
  readonly context: RenderContext;
  /** Class for each partner's name. */
  readonly nameClassName?: string | undefined;
  /** Class for the localised joiner ("&" / "و"). */
  readonly joinerClassName?: string | undefined;
  /** Use full names instead of display names. */
  readonly full?: boolean | undefined;
}

/**
 * Renders the couple's names from the localised `couple.names` message, exposing each part
 * for styling (e.g. a script ampersand) while keeping the locale's word order and joiner.
 * Names are isolated with <bdi> so mixed-script names never reorder the line.
 */
export function CoupleNames({
  context,
  nameClassName,
  joinerClassName,
  full = false,
}: CoupleNamesProps) {
  const { partner1, partner2 } = context.couple;
  const parts = translateParts(context.messages, 'couple.names', {
    partner1: full ? partner1.fullName : partner1.name,
    partner2: full ? partner2.fullName : partner2.name,
  });
  return (
    <>
      {parts.map((part, index) =>
        part.kind === 'value' ? (
          <bdi key={index} className={nameClassName}>
            {part.text}
          </bdi>
        ) : (
          <span key={index} className={joinerClassName}>
            {part.text}
          </span>
        ),
      )}
    </>
  );
}
