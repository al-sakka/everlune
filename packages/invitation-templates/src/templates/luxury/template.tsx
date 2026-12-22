import { defineReactTemplate, type FrameProps } from '@everlune/invitation-react';
import { luxuryScenes } from './scenes';
import { stylesheet } from './stylesheet';
import styles from './luxury.styles';
import { luxuryWorld } from './world';

function Frame({ children }: FrameProps) {
  return <main className={styles.page}>{children}</main>;
}

/**
 * Luxury implementation: a cinematic, candlelit scroll-world. Loaded lazily by the registry;
 * never imported eagerly.
 */
export default defineReactTemplate({
  stylesheet,
  Frame,
  world: { definition: luxuryWorld, scenes: luxuryScenes },
});
