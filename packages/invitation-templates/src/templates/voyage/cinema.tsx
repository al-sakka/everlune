import type { RenderContext } from '@everlune/invitation-core';
import styles from './cinema.styles';

/**
 * The edge of the envelope: airmail stripes either side of the stage, running with the scroll.
 * On load the envelope flap slides away.
 * Full motion only; purely decorative (see cinema.module.css).
 */
export function Lens({ context }: { readonly context: RenderContext }) {
  if (context.motion !== 'full') return null;
  return (
    <div className={styles.lens} data-sw-lens="" aria-hidden="true">
      <div>
        <i />
        <i />
        <b />
      </div>
    </div>
  );
}

/** Class for the frame element: the page's scroll timeline and the cinematic treatment. */
export const cinemaPageClass = styles.page;
