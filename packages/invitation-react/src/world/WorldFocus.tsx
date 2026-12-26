'use client';

import { useEffect, useRef } from 'react';

/**
 * Keyboard support for the cinematic presentation. Native focus scrolling brings a focused
 * element's scene on stage, but not necessarily to the moment its layer has fully entered.
 * When keyboard focus moves, this scrolls to the moment the focused element's layer is fully on stage
 * (or its scene's rest point). Renders an empty marker; does nothing in the static presentation.
 */
export function WorldFocus() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const world = marker.current?.closest<HTMLElement>('.sw-world');
    const stage = world?.querySelector<HTMLElement>('.sw-stage');
    if (!world || !stage) return;
    const onFocus = (event: FocusEvent) => {
      if (getComputedStyle(stage).position !== 'sticky') return;
      const target = event.target instanceof Element ? event.target : null;
      // Not for a mouse press or a tap, which focus a button too: moving the page under the
      // pointer would lose the click.
      if (!target?.matches(':focus-visible')) return;
      const portrait = stage.clientWidth / stage.clientHeight < 0.8;
      const layer = target.closest<HTMLElement>('[data-sw-at]');
      const scene = target.closest<HTMLElement>('[data-sw-rest]');
      const at = layer?.dataset['swAt']?.split(' ').map(Number)[portrait ? 1 : 0];
      const screens = at ?? Number(scene?.dataset['swRest']);
      if (!Number.isFinite(screens)) return;
      const top = world.getBoundingClientRect().top + window.scrollY + screens * stage.clientHeight;
      if (Math.abs(window.scrollY - top) > 2) window.scrollTo({ top, behavior: 'instant' });
    };
    world.addEventListener('focusin', onFocus);
    return () => {
      world.removeEventListener('focusin', onFocus);
    };
  }, []);

  return <span ref={marker} hidden />;
}
