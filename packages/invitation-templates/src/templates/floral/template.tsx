import { defineReactTemplate, type FrameProps } from '@everlune/invitation-react';
import { OrnamentDefs } from './ornaments';
import { floralScenes } from './scenes';
import { stylesheet } from './stylesheet';
import styles from './floral.styles';
import { floralWorld } from './world';

function Frame({ children }: FrameProps) {
  return (
    <main className={styles.page}>
      <OrnamentDefs />
      {children}
    </main>
  );
}

/**
 * Floral implementation: a dreamlike garden scroll-world. Loaded lazily by the registry; never
 * imported eagerly.
 */
export default defineReactTemplate({
  stylesheet,
  Frame,
  world: { definition: floralWorld, scenes: floralScenes },
});
