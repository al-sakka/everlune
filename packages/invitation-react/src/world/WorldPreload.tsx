'use client';

import { useEffect, useRef } from 'react';

/** How far ahead of the guest, in screens of scrolling, photos start loading. */
const AHEAD_SCREENS = 3;

/**
 * Loads photos before their scene arrives. In the cinematic presentation every scene shares one
 * sticky stage and waits off stage (moved, scaled, clipped) until its turn, so the browser's
 * native lazy loading only starts a photo when its scene is already playing: on a slow phone
 * connection the guest then sees empty frames. As the guest scrolls, this switches the photos of
 * the scenes within a few screens ahead to eager loading. It starts with the first scroll, so
 * the first screen loads exactly as before. Renders an empty marker; does nothing in the static
 * presentation, where native lazy loading works as usual.
 */
export function WorldPreload() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const world = marker.current?.closest<HTMLElement>('.sw-world');
    const stage = world?.querySelector<HTMLElement>('.sw-stage');
    if (!world || !stage) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      if (getComputedStyle(stage).position !== 'sticky') return;
      const screen = stage.clientHeight || window.innerHeight;
      const at = -world.getBoundingClientRect().top / screen;
      let pending = 0;
      for (const scene of world.querySelectorAll<HTMLElement>('[data-sw-rest]')) {
        const lazy = scene.querySelectorAll<HTMLImageElement>('img[loading="lazy"]');
        if (lazy.length === 0) continue;
        const start = parseFloat(scene.style.getPropertyValue('--sw-pre'));
        if (Number.isFinite(start) && start > at + AHEAD_SCREENS) {
          pending += lazy.length;
          continue;
        }
        for (const image of lazy) image.loading = 'eager';
      }
      if (pending === 0) stop();
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    const stop = () => {
      window.removeEventListener('scroll', schedule);
    };
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      stop();
    };
  }, []);

  return <span ref={marker} hidden />;
}
