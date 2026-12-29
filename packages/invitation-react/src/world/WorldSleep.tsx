'use client';

import { useEffect, useRef } from 'react';

/** Screens either side of its window within which a scene is awake while the page is still. */
const AHEAD = 1.25;
const BEHIND = 0.5;
/** Weak devices: more, so that a swipe rarely waits for a scene to wake (timed-glide.ts). */
const AHEAD_LITE = 2.5;
/** While the page moves only this much is woken, for jumps that outrun the stops. */
const AHEAD_MOVING = 0.5;
/** How far ahead of the guest, in screens of scrolling, photos start loading. */
const PHOTOS_AHEAD = 3;
/** Quiet time after the last scroll event before the page counts as still. */
const SETTLE_MS = 200;

/**
 * Decides, from where the guest is, which scenes are alive and which photos load.
 *
 * Scenes: every scene shares one stage, and its hundreds of scroll-driven animations are
 * otherwise restyled on every scrolled frame, which a slow phone cannot keep up with. A scene
 * far off stage carries `data-sw-asleep`, and the engine lets the browser skip its contents
 * (`content-visibility: auto`, css.ts): still readable by assistive technology, still focusable,
 * but free. The server marks the far scenes too, so the first paint doesn't pay for them;
 * without JavaScript the browser wakes them by itself. Scenes wake while the page is still, a
 * whole glide ahead, so waking never costs a frame of the motion.
 *
 * Photos: waiting off stage (moved, scaled, clipped), a photo would only start its native lazy
 * loading when its scene is already playing, and on a slow connection the guest would see empty
 * frames. The photos of the scenes within a few screens ahead are switched to eager loading
 * instead. It starts with the first scroll or timed glide, so the first screen loads exactly as before.
 *
 * While the page moves, the position is read once a frame has been drawn: inside the scroll
 * event the read would force an extra style pass on every frame. Renders an empty marker; does nothing in the static presentation, where
 * native lazy loading works as usual.
 */
export function WorldSleep() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const world = marker.current?.closest<HTMLElement>('.sw-world');
    const stage = world?.querySelector<HTMLElement>('.sw-stage');
    if (!world || !stage) return;
    const total = parseFloat(world.style.getPropertyValue('--sw-screens')) - 1;
    const scenes = [...world.querySelectorAll<HTMLElement>('.sw-scene')].map((element) => ({
      element,
      start: parseFloat(element.style.getPropertyValue('--sw-pre')),
      end: total - parseFloat(element.style.getPropertyValue('--sw-post')),
    }));

    let top = 0;
    let screen = 1;
    const measure = () => {
      top = world.getBoundingClientRect().top + window.scrollY;
      screen = stage.clientHeight || window.innerHeight;
    };
    const update = (moving: boolean) => {
      const at = (window.scrollY - top) / screen;
      const lite = document.documentElement.dataset['swLite'] !== undefined;
      // A timed glide plays scenes the scroll position has not reached yet.
      const gliding = world.dataset['swGliding'] !== undefined;
      const ahead = moving ? AHEAD_MOVING : lite ? AHEAD_LITE : AHEAD;
      for (const scene of scenes) {
        const asleep = at < scene.start - ahead || at > scene.end + BEHIND;
        // Read from the element: a timed glide wakes scenes too.
        const was = scene.element.hasAttribute('data-sw-asleep');
        if (asleep === was || (asleep && (moving || gliding))) continue;
        scene.element.toggleAttribute('data-sw-asleep', asleep);
      }
    };
    const loadPhotos = () => {
      if (getComputedStyle(stage).position !== 'sticky') return;
      const at = (window.scrollY - top) / screen;
      for (const { element, start } of scenes) {
        if (start > at + PHOTOS_AHEAD) continue;
        for (const image of element.querySelectorAll<HTMLImageElement>('img[loading="lazy"]')) {
          image.loading = 'eager';
        }
      }
    };

    let settle: ReturnType<typeof setTimeout> | undefined;
    let afterFrame: ReturnType<typeof setTimeout> | undefined;
    const still = () => {
      settle = undefined;
      measure();
      update(false);
      loadPhotos();
    };
    const scroll = () => {
      if (settle === undefined) loadPhotos();
      clearTimeout(settle);
      settle = setTimeout(still, SETTLE_MS);
      afterFrame ??= setTimeout(() => {
        afterFrame = undefined;
        update(true);
      });
    };
    measure();
    update(false);
    window.addEventListener('scroll', scroll, { passive: true });
    world.addEventListener('sw-glide', loadPhotos);
    return () => {
      clearTimeout(settle);
      clearTimeout(afterFrame);
      window.removeEventListener('scroll', scroll);
      world.removeEventListener('sw-glide', loadPhotos);
    };
  }, []);

  return <span ref={marker} hidden />;
}
