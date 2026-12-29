import type { RenderContext } from '@everlune/invitation-core';
import styles from './cinema.styles';

/**
 * The lobby lights in front of the stage: a vignette and a beam sweeping across with the scroll.
 * On load two shutters part to reveal the first scene.
 * Full motion only; purely decorative (see cinema.module.css).
 */
export function Lens({ context }: { readonly context: RenderContext }) {
  if (context.motion !== 'full') return null;
  return (
    <div className={styles.lens} data-sw-lens="" aria-hidden="true">
      <div>
        <i />
        <b />
        <b />
      </div>
    </div>
  );
}

/** Class for the frame element: the page's scroll timeline and the cinematic treatment. */
export const cinemaPageClass = styles.page;
