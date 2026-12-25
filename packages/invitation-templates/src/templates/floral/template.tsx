import { translate, type RenderContext } from '@everlune/invitation-core';
import { defineReactTemplate, type FrameProps } from '@everlune/invitation-react';
import { initials } from '../../shared/text';
import { cinemaPageClass, Lens } from './cinema';
import type { OpeningLabels } from './opening';
import { Opening } from './opening-island';
import openingStyles from './opening.island';
import { OpeningGate } from '../../shared/opening/opening-gate';
import { openingStorageKey } from '../../shared/opening/opening-script';
import { OrnamentDefs } from './ornaments';
import { floralScenes } from './scenes';
import { stylesheet } from './stylesheet';
import styles from './floral.styles';
import { floralWorld } from './world';

const openingLabels = (context: RenderContext): OpeningLabels => {
  const t = (key: Parameters<typeof translate>[1]) => translate(context.messages, key);
  return {
    invited: t('opening.invited'),
    // Keep the placeholder: the guest's name comes from the URL, on the client.
    dear: translate(context.messages, 'opening.dear', { guest: '{guest}' }),
    hint: t('opening.hint'),
    action: t('opening.action'),
    scroll: t('opening.scroll'),
    playMusic: t('music.play'),
    pauseMusic: t('music.pause'),
  };
};

function Frame({ context, children }: FrameProps) {
  // The envelope belongs to the cinematic presentation; music is offered either way.
  const envelope = context.motion === 'full';
  const storageKey = openingStorageKey(context);
  const { partner1, partner2 } = context.couple;
  return (
    <main className={`${styles.page} ${cinemaPageClass}`}>
      {envelope ? <OpeningGate storageKey={storageKey} /> : null}
      <OrnamentDefs />
      <Lens context={context} />
      {children}
      <Opening
        rootClass={openingStyles.root}
        storageKey={storageKey}
        envelope={envelope}
        names={translate(context.messages, 'couple.names', {
          partner1: partner1.name,
          partner2: partner2.name,
        })}
        initials={initials(context)}
        date={context.event.dateLong}
        labels={openingLabels(context)}
      />
    </main>
  );
}

/**
 * Floral implementation: a dreamlike garden scroll-world, shot like a film (see cinema.tsx),
 * opened from a wax-sealed envelope on a guest's first visit (see opening.tsx).
 * Loaded lazily by the registry; never imported eagerly.
 */
export default defineReactTemplate({
  stylesheet,
  Frame,
  world: { definition: floralWorld, scenes: floralScenes },
});
