/**
 * A glide for weak devices, played by the browser's compositor instead of by scrolling.
 *
 * Scrolling a scroll-driven page restyles it on the main thread for every frame, which old phones
 * cannot do in time. But a glide always ends at a known stop, so everything that will happen is
 * known when it starts: each scroll-driven animation the glide crosses is replaced by an
 * ordinary timed one with the same keyframes, paced exactly as the scroll would have paced it.
 * The page's scroll position moves once, at the end, when the originals take over again. The
 * stage is sticky and everything on it is placed by those animations, so the jump is not seen.
 *
 * Loaded only on weak devices (WorldSnap.tsx).
 */

/** Points at which the pace of a glide is sampled; straight lines in between. */
const SAMPLES = 32;

/** Where an `animation-range` offset lies on the world's timeline (0 to 1). */
const timelineOffset = (value: string, total: number, fallback: number): number => {
  const percent = /(-?[\d.]+)%/.exec(value);
  const px = /([+-]?)\s*(-?[\d.]+)px/.exec(value);
  // The browser leaves the offset out when it is the range's own start or end.
  if (!percent && !px) return fallback;
  return (
    Number(percent?.[1] ?? 0) / 100 + ((px?.[1] === '-' ? -1 : 1) * Number(px?.[2] ?? 0)) / total
  );
};

export const timedGlideSupported = () =>
  typeof Element.prototype.animate === 'function' &&
  CSS.supports('animation-timing-function', 'linear(0, 1)') &&
  CSS.supports('animation-range-start', 'contain 0%');

interface Glide {
  readonly world: HTMLElement;
  readonly stage: HTMLElement;
  /** Scroll positions in px. */
  readonly from: number;
  readonly to: number;
  readonly duration: number;
  readonly ease: (t: number) => number;
  /** The page is at `to` and the scroll-driven animations are back in charge. */
  readonly done: () => void;
}

/**
 * Starts the glide. Returns a function that drops it, leaving the scroll position alone. If the
 * browser refuses any of it, throws with everything back as it was.
 */
export const timedGlide = (glide: Glide): (() => void) => {
  const { world, stage, from, to, duration, ease, done } = glide;
  const screen = stage.clientHeight;
  const total = (parseFloat(world.style.getPropertyValue('--sw-screens')) - 1) * screen;
  const top = world.getBoundingClientRect().top + window.scrollY;
  const start = (from - top) / total;
  const end = (to - top) / total;
  const low = Math.min(start, end);
  const high = Math.max(start, end);

  // Scenes the glide passes that are still asleep (WorldSleep puts them back to sleep).
  for (const scene of world.querySelectorAll<HTMLElement>('.sw-scene[data-sw-asleep]')) {
    const sceneStart = parseFloat(scene.style.getPropertyValue('--sw-s')) / 100;
    const sceneEnd = parseFloat(scene.style.getPropertyValue('--sw-e')) / 100;
    if (sceneStart <= high && sceneEnd >= low) scene.removeAttribute('data-sw-asleep');
  }

  // Read everything first, then change everything: one style pass each.
  const crossed = new Map<HTMLElement, { effect: KeyframeEffect; a: number; b: number }[]>();
  const moving = new Set<HTMLElement>();
  for (const animation of document.getAnimations()) {
    if (!(animation instanceof CSSAnimation) || animation.timeline === document.timeline) continue;
    const { effect, animationName } = animation;
    if (!(effect instanceof KeyframeEffect) || effect.pseudoElement !== null) continue;
    const { target } = effect;
    if (!(target instanceof HTMLElement) || !world.contains(target)) continue;
    // Only decides what takes taps, which nothing does during a glide.
    if (animationName === 'sw-live' || target.closest('[data-sw-asleep]')) continue;
    const style = getComputedStyle(target);
    const index = style.animationName.split(', ').indexOf(animationName);
    const at = (side: 'start' | 'end') =>
      style.getPropertyValue(`animation-range-${side}`).split(', ')[index] ?? '';
    const a = timelineOffset(at('start'), total, 0);
    const b = timelineOffset(at('end'), total, 1);
    const list = crossed.get(target);
    if (list) list.push({ effect, a, b });
    else crossed.set(target, [{ effect, a, b }]);
    if (a < high && b > low) moving.add(target);
  }
  const plan = [...crossed]
    .filter(([target]) => moving.has(target))
    .map(([target, list]) => ({
      target,
      parts: list
        .map(({ effect, a, b }) => {
          const progress = (p: number) =>
            b - a < 1e-6 ? Number(p > a) : Math.min(1, Math.max(0, (p - a) / (b - a)));
          return { effect, progress, fill: effect.getTiming().fill };
        })
        // Out of effect for the whole glide: a scene's way in once it is in, or its way out before.
        .filter(
          ({ progress, fill }) =>
            !(fill === 'forwards' && progress(high) === 0) &&
            !(fill === 'backwards' && progress(low) === 1),
        )
        .map(({ effect, progress }) => ({
          keyframes: effect.getKeyframes().map((keyframe): Keyframe => {
            const { computedOffset, composite, ...rest } = keyframe;
            return { ...rest, offset: computedOffset, composite };
          }),
          easing: `linear(${Array.from({ length: SAMPLES + 1 }, (_, i) =>
            progress(start + (end - start) * ease(i / SAMPLES)).toFixed(4),
          ).join(',')})`,
        })),
    }));

  // Two animations of one property on an element keep it off the compositor, so the originals
  // must be gone before their replacements start.
  const playing: Animation[] = [];
  let over = false;
  const drop = () => {
    if (over) return;
    over = true;
    for (const animation of playing) animation.cancel();
    for (const { target } of plan) target.style.removeProperty('animation');
    delete world.dataset['swGliding'];
  };
  world.dataset['swGliding'] = '';
  try {
    for (const { target } of plan) target.style.setProperty('animation', 'none', 'important');
    stage.getBoundingClientRect();
    for (const { target, parts } of plan) {
      for (const { keyframes, easing } of parts) {
        playing.push(target.animate(keyframes, { duration, easing, fill: 'both' }));
      }
    }
  } catch (error) {
    drop();
    throw error;
  }
  const finish = () => {
    if (over) return;
    drop();
    window.scrollTo({ top: to, behavior: 'instant' });
    done();
  };
  const last = playing.at(-1);
  if (last) last.onfinish = finish;
  else finish();
  return drop;
};
