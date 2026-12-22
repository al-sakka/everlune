import { defineReactTemplate, type FrameProps } from '@everlune/invitation-react';
import { minimalistScenes } from './scenes';
import { stylesheet } from './stylesheet';
import styles from './minimalist.styles';
import { minimalistWorld } from './world';

function Frame({ children }: FrameProps) {
  return <main className={styles.page}>{children}</main>;
}

/**
 * Minimalist implementation: an editorial scroll-world. Loaded lazily by the registry; never
 * imported eagerly.
 */
export default defineReactTemplate({
  stylesheet,
  Frame,
  world: { definition: minimalistWorld, scenes: minimalistScenes },
});
