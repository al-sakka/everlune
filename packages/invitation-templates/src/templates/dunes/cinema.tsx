import type { RenderContext } from '@everlune/invitation-core';
import styles from './cinema.styles';

/**
 * Low light in front of the stage: a warm edge and dust drifting through it with the scroll.
 * On load the drapes of the tent are drawn aside.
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
