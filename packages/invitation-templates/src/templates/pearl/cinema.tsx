import type { RenderContext } from '@everlune/invitation-core';
import styles from './cinema.styles';

/**
 * The water in front of the stage: depth closing in at the edges, caustic light sliding by with the
 * scroll. On load the view surfaces out of the deep.
 * Full motion only; purely decorative (see cinema.module.css).
 */
export function Lens({ context }: { readonly context: RenderContext }) {
  if (context.motion !== 'full') return null;
  return (
    <div className={styles.lens} data-sw-lens="" aria-hidden="true">
      <div>
        <i />
        <b />
      </div>
    </div>
  );
}

/** Class for the frame element: the page's scroll timeline and the cinematic treatment. */
export const cinemaPageClass = styles.page;
