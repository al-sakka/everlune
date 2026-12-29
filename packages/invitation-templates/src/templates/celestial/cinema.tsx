import type { RenderContext } from '@everlune/invitation-core';
import styles from './cinema.styles';

/**
 * The sky in front of the stage: a soft vignette, a veil of aurora drifting with the scroll and a
 * shooting star crossing the top of the frame. On load an iris opens on the first scene.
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
