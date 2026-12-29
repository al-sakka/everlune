import type { RenderContext } from '@everlune/invitation-core';
import styles from './cinema.styles';

/**
 * The "film" in front of the stage: an opening curtain, lens vignette, grain, a drifting light
 * leak and out-of-focus petals passing the camera (see cinema.module.css). Full motion only;
 * purely decorative.
 */
export function Lens({ context }: { readonly context: RenderContext }) {
  if (context.motion !== 'full') return null;
  return (
    <div className={styles.lens} data-sw-lens="" aria-hidden="true">
      <div>
        <i />
        <i />
        <b />
        <b />
      </div>
    </div>
  );
}

/** Class for the frame element: the page's scroll timeline and the cinematic treatment. */
export const cinemaPageClass = styles.page;
