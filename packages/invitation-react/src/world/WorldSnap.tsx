'use client';

import { useEffect, useRef } from 'react';
import type { timedGlide } from './timed-glide';

/** Stops closer together than this (in screens) are merged into one. */
const MIN_GAP = 0.35;
/** Quiet time after the last scroll event before the page counts as still (no `scrollend`). */
const SETTLE_MS = 180;
/** A swipe longer than this (px) moves to the neighbouring stop. */
const SWIPE_PX = 24;
/** Wheel travel (px) that counts as a step. */
const WHEEL_PX = 40;
/** A pause this long (ms) separates wheel gestures; shorter gaps are one gesture's momentum. */
const WHEEL_GESTURE_GAP_MS = 140;

/** A frame longer than this (ms) is a slow one: under about 33 frames a second. */
const SLOW_FRAME_MS = 30;
const LITE_KEY = 'everlune:lite';

/**
 * Whether this device needs the light rendering: little memory, a phone with few cores, or one
 * that has already dropped frames in this visit. `openingScript` (invitation-templates) makes
 * the same decision before the first paint, and the homepage film (apps/web Film.tsx) uses it too;
 * keep the three in step.
 */
const needsLite = () => {
  try {
    if (window.sessionStorage.getItem(LITE_KEY)) return true;
  } catch {
    // Blocked storage: decide from the device alone.
  }
  const { deviceMemory, hardwareConcurrency } = navigator as Navigator & { deviceMemory?: number };
  return (
    deviceMemory !== undefined &&
    (deviceMemory <= 4 ||
      (hardwareConcurrency <= 4 && window.matchMedia('(pointer: coarse)').matches))
  );
};

/** How long a glide takes: brisk, yet long enough to see the motion; longer for longer moves. */
const glideMs = (screens: number) => Math.min(1400, 650 + 300 * screens);
/** Gentle in and out, like a camera dolly. */
const ease = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

const typing = (target: EventTarget | null) =>
  target instanceof Element &&
  target.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') !==
    null;

/** Inside an open dialog (the reply form) or anything marked `data-sw-free`: native scrolling. */
const free = (target: EventTarget | null) =>
  target instanceof Element && target.closest('dialog[open], [data-sw-free]') !== null;

/**
 * Paced scrolling for the cinematic presentation, so no section is ever skipped or rushed.
 *
 * Every moment where something is fully on stage is a stop: each scene's rest point
 * (`data-sw-rest`) and each content layer's rest point (`data-sw-at`, e.g. every story beat),
 * plus the start and the end of the world (and the page). A swipe, a wheel gesture or a key
 * glides to the neighbouring stop at a steady, watchable pace, playing the motion in between;
 * a gesture made during a glide is queued, so a fast flick still visits every stop in turn.
 * Stops follow the active composition (landscape or portrait, decided like the engine's
 * container query). Pinch zoom, text fields, the scrollbar and focus scrolling stay native.
 *
 * While the page scrolls, the world carries `data-sw-scrolling`; the engine pauses ambient,
 * time-based motion on decorative layers then, so every frame goes to the scroll.
 *
 * Glides also measure the device: when most frames of one come late, the page switches to the
 * light rendering (`data-sw-lite` on <html>, InvitationView.module.css) as the next one starts, for this visit.
 *
 * With the light rendering, glides don't scroll the page along: the browser plays the whole
 * move at once, off the main thread, and the page scrolls once at the end (timed-glide.ts).
 *
 * Renders an empty marker; does nothing in the static presentation or behind the envelope.
 */
export function WorldSnap() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const world = marker.current?.closest<HTMLElement>('.sw-world');
    const stage = world?.querySelector<HTMLElement>('.sw-stage');
    if (!world || !stage) return;
    const root = document.documentElement;
    if (needsLite()) root.dataset['swLite'] = '';

    const active = () =>
      root.dataset['envelope'] === undefined && getComputedStyle(stage).position === 'sticky';

    /** Stop times in screens for one composition. */
    const times = (portrait: boolean): number[] => {
      const found = [0];
      for (const scene of world.querySelectorAll<HTMLElement>('[data-sw-rest]')) {
        found.push(Number(scene.dataset['swRest']));
      }
      for (const layer of world.querySelectorAll<HTMLElement>('[data-sw-at]')) {
        if (layer.dataset['swOnly'] === 'static') continue;
        if (layer.dataset['swHide'] === (portrait ? 'portrait' : 'landscape')) continue;
        found.push(Number(layer.dataset['swAt']?.split(' ')[portrait ? 1 : 0]));
      }
      // The world's end: the last frame of the timeline.
      const screens = Number(getComputedStyle(world).getPropertyValue('--sw-screens'));
      if (Number.isFinite(screens) && screens > 0) found.push(screens - 1);
      const merged: number[] = [];
      for (const time of found.filter(Number.isFinite).sort((a, b) => a - b)) {
        const last = merged.at(-1);
        if (last === undefined || time - last >= MIN_GAP) merged.push(time);
      }
      return merged;
    };

    /** Stop positions in px, top of the page and end of the page included. */
    const positions = (): number[] => {
      const height = stage.clientHeight;
      const top = world.getBoundingClientRect().top + window.scrollY;
      const max = root.scrollHeight - window.innerHeight;
      const portrait = stage.clientWidth / height < 0.8;
      // A screen of scroll is exactly the stage height.
      const all = [0, ...times(portrait).map((t) => top + t * height), max];
      return [...new Set(all.map((p) => Math.round(Math.min(Math.max(p, 0), max))))].sort(
        (a, b) => a - b,
      );
    };

    let frame = 0;
    let task: ReturnType<typeof setTimeout> | undefined;
    let gliding = false;
    let queued: 1 | -1 | 0 = 0;
    let struggling = false;
    /** Weak devices only: plays a glide on the compositor (timed-glide.ts). */
    let timed: typeof timedGlide | undefined;
    let drop: (() => void) | undefined;
    /** Where the timed glide started (px), and where it is going (screens into the world). */
    let leftFrom = 0;
    let bound = 0;
    let requested = false;
    const loadTimed = () => {
      if (requested) return;
      requested = true;
      import('./timed-glide').then(
        (module) => {
          if (module.timedGlideSupported()) timed = module.timedGlide;
        },
        () => undefined, // Not fetched: glides scroll, as everywhere else.
      );
    };
    if (root.dataset['swLite'] !== undefined) loadTimed();

    const arrive = () => {
      gliding = false;
      drop = undefined;
      const next = queued;
      queued = 0;
      if (next !== 0) go(next);
    };

    const glide = (to: number) => {
      const from = window.scrollY;
      const distance = to - from;
      gliding = true;
      // With the page already moving, ambient motion stopping goes unnoticed.
      if (struggling && root.dataset['swLite'] === undefined) {
        root.dataset['swLite'] = '';
        loadTimed();
        try {
          window.sessionStorage.setItem(LITE_KEY, '1');
        } catch {
          // Blocked storage: measured again on the next page.
        }
      }
      const duration = glideMs(Math.abs(distance) / stage.clientHeight);
      if (timed) {
        leftFrom = from;
        bound = (to - world.getBoundingClientRect().top - from) / stage.clientHeight;
        // The page only scrolls at the end: tells WorldSleep to load photos now.
        world.dispatchEvent(new Event('sw-glide'));
        try {
          drop = timed({ world, stage, from, to, duration, ease, done: arrive });
          return;
        } catch {
          timed = undefined; // Glides scroll from now on, this one included.
        }
      }
      let frames = 0;
      let slow = 0;
      let last = 0;
      const start = performance.now();
      const move = (t: number) => {
        window.scrollTo({ top: from + distance * ease(t), behavior: 'instant' });
        if (t < 1) {
          frame = requestAnimationFrame(step);
          return;
        }
        if (frames > 3 && slow * 2 > frames) struggling = true;
        arrive();
      };
      const step = (now: number) => {
        if (last > 0) {
          frames++;
          if (now - last > SLOW_FRAME_MS) slow++;
        }
        last = now;
        // Scrolled just after this frame is drawn, not inside it: here the frame's animations have
        // moved on already, so scrolling would restyle the page twice per frame.
        task = setTimeout(move, 0, Math.min(1, (now - start) / duration));
      };
      frame = requestAnimationFrame(step);
    };

    function go(direction: 1 | -1) {
      if (gliding) {
        queued = direction;
        return;
      }
      const y = window.scrollY;
      const list = positions();
      const next =
        direction > 0 ? list.find((p) => p > y + 2) : list.filter((p) => p < y - 2).at(-1);
      if (next !== undefined) glide(next);
    }

    // Touch: the page doesn't follow the finger; a swipe glides to the next stop.
    let touchY: number | undefined;
    let touchX = 0;
    let swiped = false;
    const touchStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      touchY = undefined;
      if (!touch || event.touches.length !== 1 || !active() || typing(event.target)) return;
      if (free(event.target)) return;
      touchY = touch.clientY;
      touchX = touch.clientX;
      swiped = false;
    };
    const touchMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (touchY === undefined) return;
      if (!touch || event.touches.length !== 1) {
        touchY = undefined;
        return;
      }
      event.preventDefault();
      const dy = touchY - touch.clientY;
      if (!swiped && Math.abs(dy) > SWIPE_PX && Math.abs(dy) > Math.abs(touchX - touch.clientX)) {
        swiped = true;
        go(dy > 0 ? 1 : -1);
      }
    };

    // Wheel and trackpad: one gesture, one stop; momentum after it is absorbed.
    let wheelTravel = 0;
    let wheelAt = 0;
    let wheelSpent = false;
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || !active() || typing(event.target) || free(event.target)) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      const now = performance.now();
      if (now - wheelAt > WHEEL_GESTURE_GAP_MS) {
        wheelTravel = 0;
        wheelSpent = false;
      }
      wheelAt = now;
      if (wheelSpent) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      wheelTravel += event.deltaY * unit;
      if (Math.abs(wheelTravel) >= WHEEL_PX) {
        wheelSpent = true;
        go(wheelTravel > 0 ? 1 : -1);
      }
    };

    // Keyboard: arrows, Page Up/Down and Space step through the stops.
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (!active() || typing(event.target) || free(event.target)) return;
      const onControl =
        event.target instanceof Element &&
        event.target.closest('a, button, summary, [role="button"]') !== null;
      const space = event.key === ' ' && !onControl;
      let direction: 1 | -1 | 0 = 0;
      if (event.key === 'ArrowDown' || event.key === 'PageDown' || (space && !event.shiftKey)) {
        direction = 1;
      } else if (event.key === 'ArrowUp' || event.key === 'PageUp' || (space && event.shiftKey)) {
        direction = -1;
      }
      if (direction === 0) return;
      event.preventDefault();
      go(direction);
    };

    let settle: ReturnType<typeof setTimeout> | undefined;
    const still = () => {
      clearTimeout(settle);
      delete world.dataset['swScrolling'];
    };
    /** A timed glide gives way to anything else that moves the page, such as focus. */
    const giveWay = () => {
      // The page rests where the glide began until it ends, so an unchanged position is only the
      // late scroll event of the glide before it.
      if (!drop || Math.abs(window.scrollY - leftFrom) < 1) return;
      drop();
      queued = 0;
      arrive();
    };
    /** The stops have moved (a rotation): the timed glide ends at once, on the one it was bound for. */
    const resized = () => {
      if (!drop) return;
      drop();
      queued = 0;
      arrive();
      const goal = world.getBoundingClientRect().top + window.scrollY + bound * stage.clientHeight;
      const top = positions().reduce((a, b) => (Math.abs(b - goal) < Math.abs(a - goal) ? b : a));
      window.scrollTo({ top, behavior: 'instant' });
    };
    const moving = () => {
      giveWay();
      world.dataset['swScrolling'] ??= '';
      clearTimeout(settle);
      settle = setTimeout(still, SETTLE_MS);
    };

    window.addEventListener('touchstart', touchStart, { passive: true });
    window.addEventListener('touchmove', touchMove, { passive: false });
    window.addEventListener('wheel', wheel, { passive: false });
    window.addEventListener('keydown', key);
    window.addEventListener('scroll', moving, { passive: true });
    window.addEventListener('scrollend', still);
    window.addEventListener('resize', resized);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(task);
      window.removeEventListener('touchstart', touchStart);
      window.removeEventListener('touchmove', touchMove);
      window.removeEventListener('wheel', wheel);
      window.removeEventListener('keydown', key);
      window.removeEventListener('scroll', moving);
      window.removeEventListener('scrollend', still);
      window.removeEventListener('resize', resized);
      drop?.();
      still();
    };
  }, []);

  return <span ref={marker} hidden />;
}
