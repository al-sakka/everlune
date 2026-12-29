import type { RenderContext } from '@everlune/invitation-core';
import styles from './cinema.styles';

/**
 * The air of the courtyard in front of the stage: warm dusk at the edges and shafts of light through a
 * pierced screen that travel with the scroll. On load the first scene is seen through a doorway.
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
