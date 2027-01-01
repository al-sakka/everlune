import { defineScrollWorld } from '@everlune/invitation-core';

/**
 * Floral — "dreamlike garden". A slow, floating walk down a garden path: the camera drifts
 * downward through every scene, foliage parts to let you in, petals fall past on the front
 * plane at their own depth, photographs are set down as keepsake prints and blossoms bloom
 * around the text. Motion is soft and rounded (gentle easing, slight rotations); every
 * hand-over is a push-in through the scene's focal point.
 *
 * Coordinates are stage percentages; `portrait` boxes and motions recompose every scene for
 * phones.
 */

type Motion = {
  readonly preset:
    'fade' | 'rise' | 'drop' | 'zoom-in' | 'zoom-out' | 'slide-start' | 'slide-end' | 'iris';
  readonly from: number;
  readonly to: number;
  readonly ease?: 'gentle' | 'out' | 'in' | 'cinematic' | 'linear' | 'linger';
  readonly amount?: number;
};

const fadeIn = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'gentle' });
const rise = (from: number, to: number, amount = 5): Motion => ({
  preset: 'rise',
  from,
  to,
  ease: 'out',
  amount,
});
const bloom = (from: number, to: number, amount = 0.25): Motion => ({
  preset: 'zoom-in',
  from,
  to,
  ease: 'out',
  amount,
});
const floatAway = (from: number, to: number, amount = 5): Motion => ({
  preset: 'drop',
  from,
  to,
  ease: 'in',
  amount,
});
const fadeOut = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'in' });

/**
 * Every hand-over is a push-in: the camera dives through the scene's focal point (horizontally
 * centred, `y` percent down) while the next scene settles in from further away, with the lens
 * racking focus in between (cinema.module.css).
 */
const zoomThrough = (strength: number, y: number, length = 0.8) =>
  ({ type: 'zoom', length, strength, origin: { x: 50, y } }) as const;

const head = { landscape: { x: 50, y: 13, w: 64 }, portrait: { x: 50, y: 10, w: 88 } } as const;

/** Descending "garden path" camera. */
const descend = (amount: number, zoom = 0) =>
  ({
    landscape: {
      from: { y: -amount / 2, zoom: 1 + zoom },
      to: { y: amount / 2, zoom: 1 },
      ease: 'linear',
    },
    portrait: {
      from: { y: -amount / 2, zoom: 1 + zoom },
      to: { y: amount / 2, zoom: 1 },
      ease: 'linear',
    },
  }) as const;

/**
 * Falling petals: a handful of small shapes on the front plane, each drifting down with its own
 * spin. They keep to the side margins, alternating sides, with only a slight sway, so they never
 * cross the text. Deterministic positions (no randomness).
 */
export const PETALS = 4;
const petals = (seed: number) =>
  Array.from({ length: PETALS }, (_, index) => {
    const k = (seed * 7 + index * 13) % 17;
    const start = (index + seed) % 2 === 0;
    const edge = (inset: number) => (start ? inset : 100 - inset);
    const y = 18 + ((k * 9) % 60);
    const w = 1.6 + (k % 3) * 0.5;
    const sway = k % 2 === 0 ? 1 : -1;
    return {
      id: `petal-${String(index + 1)}`,
      box: {
        landscape: { x: edge(2 + (k % 6)), y, w, aspect: 0.7 },
        portrait: { x: edge(2 + (k % 2)), y, w, aspect: 0.7 },
      },
      drift: {
        landscape: {
          x: sway * 3,
          y: 42 + (k % 4) * 9,
          rotate: 60 + (k % 6) * 10,
          ease: 'linear' as const,
        },
        portrait: {
          x: sway * 2,
          y: 32 + (k % 4) * 7,
          rotate: 60 + (k % 6) * 10,
          ease: 'linear' as const,
        },
      },
    };
  });

/** Foliage that frames the opening and slides outward as the guest scrolls in. */
const branches = [
  {
    id: 'branch-1',
    box: {
      landscape: { x: 9, y: 10, w: 34, aspect: 1.78, rotate: 25 },
      portrait: { x: 14, y: 6, w: 70, aspect: 1.78, rotate: 20 },
    },
    exit: { preset: 'slide-start', from: 0.08, to: 0.75, ease: 'in', amount: 30 },
    drift: { rotate: 9, y: -3 },
  },
  {
    id: 'branch-2',
    box: {
      landscape: { x: 91, y: 12, w: 30, aspect: 1.78, rotate: -20 },
      portrait: { x: 88, y: 5, w: 62, aspect: 1.78, rotate: -24 },
    },
    exit: { preset: 'slide-end', from: 0.06, to: 0.7, ease: 'in', amount: 30 },
    drift: { rotate: -9, y: -3 },
  },
  {
    id: 'branch-3',
    box: {
      landscape: { x: 8, y: 90, w: 32, aspect: 1.78, rotate: 18 },
      portrait: { x: 10, y: 99, w: 58, aspect: 1.78, rotate: 12 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.8, ease: 'in', amount: 30 },
    drift: { rotate: -8, y: 3 },
  },
  {
    id: 'branch-4',
    box: {
      landscape: { x: 92, y: 88, w: 36, aspect: 1.78, rotate: -14 },
      portrait: { x: 90, y: 100, w: 60, aspect: 1.78, rotate: -10 },
    },
    exit: { preset: 'slide-end', from: 0.12, to: 0.8, ease: 'in', amount: 30 },
    drift: { rotate: 8, y: 3 },
  },
] as const;

const opening = (withPhoto: boolean) =>
  ({
    id: withPhoto ? 'opening-photo' : 'opening',
    length: 1.7,
    rest: 0,
    camera: {
      landscape: { from: { zoom: 1 }, to: { zoom: 1.1, y: 3 }, ease: 'linear' },
      portrait: { from: { zoom: 1 }, to: { zoom: 1.08, y: 2 }, ease: 'linear' },
    },
    transition: zoomThrough(2, 50),
    layers: [
      {
        id: 'glow',
        box: withPhoto
          ? {
              landscape: { x: 33, y: 50, w: 56, aspect: 1 },
              portrait: { x: 50, y: 28, w: 150, aspect: 1 },
            }
          : {
              landscape: { x: 50, y: 48, w: 62, aspect: 1 },
              portrait: { x: 50, y: 46, w: 160, aspect: 1 },
            },
        drift: { zoom: 0.12 },
      },
      ...branches,
      ...(withPhoto
        ? ([
            {
              id: 'arch',
              box: {
                landscape: { x: 33, y: 52, w: 27, aspect: 0.74 },
                // On phones the print leaves the lower half to the type, which stacks below it.
                portrait: { x: 50, y: 26, w: 54, aspect: 0.78, fitHeight: true },
              },
              drift: { zoom: 0.06, y: -1 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 67, y: 24, w: 46 }, portrait: { x: 50, y: 48.5, w: 88 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 67, y: 44, w: 48 }, portrait: { x: 50, y: 61.5, w: 92 } },
            },
            {
              id: 'invite',
              box: { landscape: { x: 67, y: 62, w: 40 }, portrait: { x: 50, y: 74, w: 84 } },
            },
            {
              id: 'meta',
              box: { landscape: { x: 67, y: 72, w: 44 }, portrait: { x: 50, y: 82.5, w: 88 } },
            },
            {
              id: 'tagline',
              box: { landscape: { x: 67, y: 82, w: 40 }, portrait: { x: 50, y: 94, w: 86 } },
              hide: 'portrait',
            },
          ] as const)
        : ([
            {
              id: 'wreath',
              box: {
                landscape: { x: 50, y: 46, w: 40, aspect: 1 },
                portrait: { x: 50, y: 44, w: 104, aspect: 1, fitHeight: true },
              },
              drift: { rotate: 8, zoom: 0.04 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 50, y: 21, w: 60 }, portrait: { x: 50, y: 20, w: 86 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 50, y: 45, w: 34 }, portrait: { x: 50, y: 44, w: 62 } },
            },
            {
              id: 'invite',
              box: { landscape: { x: 50, y: 70, w: 50 }, portrait: { x: 50, y: 68, w: 84 } },
            },
            {
              id: 'meta',
              box: { landscape: { x: 50, y: 79, w: 44 }, portrait: { x: 50, y: 77, w: 88 } },
            },
            {
              id: 'tagline',
              box: { landscape: { x: 50, y: 87, w: 54 }, portrait: { x: 50, y: 86, w: 86 } },
            },
          ] as const)),
      ...petals(1),
    ],
  }) as const;

/** Story beats: paragraph pages then milestones, each owning part of the walk. */
const storyLayers = (
  paragraphs: { from: number; to: number },
  milestones: { from: number; to: number },
  suffix: string,
) =>
  [
    {
      id: `para${suffix}`,
      box: { landscape: { x: 50, y: 56, w: 46 }, portrait: { x: 50, y: 55, w: 72 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: rise(0.08, 0.3, 7),
      exit: floatAway(0.72, 0.92, 7),
    },
    {
      id: `bud${suffix}`,
      box: {
        landscape: { x: 50, y: 32, w: 7, aspect: 1 },
        portrait: { x: 50, y: 36, w: 34, aspect: 1 },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: { preset: 'iris', from: 0, to: 0.3, ease: 'out' },
      exit: fadeOut(0.76, 0.96),
      drift: { rotate: 45 },
    },
    {
      id: `milestone${suffix}`,
      box: { landscape: { x: 50, y: 58, w: 46 }, portrait: { x: 50, y: 62, w: 72 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: rise(0.16, 0.38, 7),
      exit: floatAway(0.72, 0.92, 7),
    },
    // A milestone with a photo: a keepsake print set down beside (landscape) or above
    // (portrait) its text, in the same beat slot as a plain milestone.
    {
      id: `snap${suffix}`,
      box: {
        landscape: { x: 32, y: 56, w: 23, aspect: 0.78 },
        portrait: { x: 50, y: 39, w: 56, aspect: 0.8, fitHeight: true },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: rise(0.04, 0.32, 8),
      exit: floatAway(0.72, 0.94, 8),
      drift: { landscape: { y: -3, rotate: -1.5 }, portrait: { zoom: 0.05 } },
    },
    {
      id: `moment${suffix}`,
      box: { landscape: { x: 66, y: 56, w: 36 }, portrait: { x: 50, y: 71, w: 72 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: rise(0.16, 0.38, 7),
      exit: floatAway(0.72, 0.92, 7),
    },
  ] as const;

/**
 * The story's opening print: the couple as children, side by side, with the paragraphs set
 * beneath it on phones (beside it on wider screens). It stays while the paragraphs play and,
 * when moments follow, floats away as they begin.
 */
const childhoodLayers = (
  paragraphs: { from: number; to: number },
  suffix: string,
  leaves: boolean,
) =>
  [
    {
      id: `childhood${suffix}`,
      box: {
        // A 4:3 photograph inside the print's paper margins (floral.module.css `.window`).
        landscape: { x: 30, y: 54, w: 30, aspect: 1.1 },
        portrait: { x: 50, y: 35, w: 72, aspect: 1.1, fitHeight: true },
      },
      enter: rise(0.02, paragraphs.from + 0.05, 8),
      // Gone just before the first moment's print starts to rise (its beat opens at
      // `paragraphs.to - 0.02` and it enters from 4% in), leaving together with the last page.
      ...(leaves ? { exit: floatAway(paragraphs.to - 0.06, paragraphs.to - 0.015, 8) } : {}),
      drift: { landscape: { y: -2, rotate: -0.5 }, portrait: { zoom: 0.05 } },
    },
    {
      id: `para-under${suffix}`,
      box: { landscape: { x: 69, y: 54, w: 38 }, portrait: { x: 50, y: 73, w: 72 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: rise(0.08, 0.3, 7),
      exit: floatAway(0.72, 0.92, 7),
    },
  ] as const;

/** The couple: an optional introduction inside a wreath, then two portrait prints, in turn. */
const couple = (withIntro: boolean) => {
  /** Without an introduction the portraits arrive straight away. */
  const o = (t: number) =>
    withIntro ? t : Math.max(0.02, Math.round((t - 0.26) * 1.3 * 100) / 100);
  return {
    id: withIntro ? 'couple' : 'couple-brief',
    /*
     * Long enough that, on phones, the introduction and each partner get about a screen of
     * scroll of their own: each is a scroll stop, and stops closer than one swipe get skipped.
     */
    length: withIntro ? 4.2 : 3.4,
    rest: withIntro ? 0.78 : 0.66,
    camera: descend(6, 0.03),
    transition: zoomThrough(1.8, 46),
    layers: [
      { id: 'heading', box: head, enter: fadeIn(0.02, 0.16) },
      ...(withIntro
        ? ([
            {
              id: 'halo',
              // The intro sits inside the wreath's clear centre (~60% of its width).
              box: {
                landscape: { x: 50, y: 52, w: 34, aspect: 1 },
                portrait: { x: 50, y: 50, w: 88, aspect: 1 },
              },
              enter: bloom(0.02, 0.2, 0.3),
              exit: { preset: 'zoom-out', from: 0.3, to: 0.4, ease: 'in', amount: 0.6 },
              drift: { rotate: 18 },
            },
            {
              id: 'intro',
              box: { landscape: { x: 50, y: 52, w: 19 }, portrait: { x: 50, y: 50, w: 50 } },
              enter: rise(0.05, 0.22),
              exit: fadeOut(0.3, 0.36),
            },
          ] as const)
        : []),
      {
        id: 'vine',
        box: { x: 50, y: 40, w: 16, aspect: 3 },
        hide: 'portrait',
        enter: { preset: 'reveal-start', from: o(0.44), to: o(0.6), ease: 'out' },
      },
      {
        id: 'photo-1',
        box: {
          landscape: { x: 29, y: 40, w: 18, aspect: 0.74 },
          portrait: { x: 50, y: 35.5, w: 56, aspect: 0.76, fitHeight: true },
        },
        enter: {
          landscape: rise(o(0.36), o(0.52), 8),
          portrait: rise(o(0.33), o(0.41), 8),
        },
        exit: { portrait: floatAway(o(0.55), o(0.61), 8) },
        drift: { landscape: { y: -2, rotate: -1.5 }, portrait: { zoom: 0.05 } },
      },
      {
        id: 'about-1',
        box: { landscape: { x: 29, y: 77, w: 30 }, portrait: { x: 50, y: 70, w: 88 } },
        enter: { landscape: rise(o(0.4), o(0.54)), portrait: rise(o(0.35), o(0.43)) },
        exit: { portrait: floatAway(o(0.55), o(0.61)) },
      },
      {
        id: 'photo-2',
        box: {
          landscape: { x: 71, y: 40, w: 18, aspect: 0.74 },
          portrait: { x: 50, y: 35.5, w: 56, aspect: 0.76, fitHeight: true },
        },
        enter: {
          landscape: rise(o(0.4), o(0.56), 8),
          portrait: rise(o(0.6), o(0.68), 8),
        },
        drift: { landscape: { y: 2, rotate: 1.5 }, portrait: { zoom: 0.05 } },
      },
      {
        id: 'about-2',
        box: { landscape: { x: 71, y: 77, w: 30 }, portrait: { x: 50, y: 70, w: 88 } },
        enter: { landscape: rise(o(0.44), o(0.58)), portrait: rise(o(0.62), o(0.7)) },
      },
      ...petals(2),
    ],
  } as const;
};

export const floralWorld = defineScrollWorld({
  id: 'floral',
  version: '2.0.0',
  settings: { depth: { back: 0.35, mid: 1, front: 2.4 } },
  scenes: [
    opening(false),
    opening(true),
    couple(true),
    couple(false),
    {
      id: 'story',
      length: 1,
      // About a screen per beat: every paragraph, moment and milestone is a scroll stop.
      perBeat: 1.2,
      rest: 0.14,
      camera: {
        landscape: { from: { y: -10 }, to: { y: 10 }, ease: 'linear' },
        portrait: { from: { y: -8 }, to: { y: 8 }, ease: 'linear' },
      },
      transition: zoomThrough(2, 50),
      layers: [
        {
          id: 'path',
          box: {
            landscape: { x: 15, y: 50, w: 22, h: 150 },
            // In the margin: the captions (72% wide) never cross its curves.
            portrait: { x: 0, y: 50, w: 40, h: 150 },
          },
        },
        { id: 'heading', box: head, enter: fadeIn(0, 0.06) },
        // Paragraphs are few, moments and milestones many: share the scene so beats pace evenly.
        ...storyLayers({ from: 0.05, to: 0.36 }, { from: 0.34, to: 0.9 }, ''),
        ...storyLayers({ from: 0.05, to: 0.88 }, { from: 0.05, to: 0.88 }, '-solo'),
        ...childhoodLayers({ from: 0.05, to: 0.36 }, '', true),
        ...childhoodLayers({ from: 0.05, to: 0.88 }, '-solo', false),
        ...petals(3),
      ],
    },
    {
      id: 'countdown',
      length: 1.6,
      rest: 0.5,
      camera: {
        landscape: { from: { zoom: 1.12, y: -3 }, to: { zoom: 1, y: 3 }, ease: 'gentle' },
        portrait: { from: { zoom: 1.1, y: -2 }, to: { zoom: 1, y: 2 }, ease: 'gentle' },
      },
      transition: zoomThrough(2.6, 52),
      layers: [
        // The timer sits inside the ring's clear centre (~72% of its width); the heading rides
        // above the ring and the date below it, never on the blossoms.
        {
          id: 'ring',
          box: {
            landscape: { x: 50, y: 50, w: 30, aspect: 1 },
            portrait: { x: 50, y: 50, w: 96, aspect: 1 },
          },
          enter: bloom(0.02, 0.3, 0.35),
          drift: { rotate: 36 },
        },
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 11, w: 60 }, portrait: { x: 50, y: 17, w: 86 } },
          enter: fadeIn(0.04, 0.2),
        },
        {
          id: 'timer',
          box: { landscape: { x: 50, y: 50, w: 26 }, portrait: { x: 50, y: 50, w: 70 } },
          enter: bloom(0.1, 0.34, 0.15),
        },
        {
          id: 'date',
          box: { landscape: { x: 50, y: 89, w: 60 }, portrait: { x: 50, y: 83, w: 86 } },
          enter: fadeIn(0.24, 0.4),
        },
        ...petals(4),
      ],
    },
    {
      id: 'celebration',
      // On phones the date and the venue arrive in turn, each with about a screen of its own.
      length: 3.6,
      rest: 0.62,
      camera: descend(5),
      transition: zoomThrough(1.8, 56),
      layers: [
        { id: 'heading', box: head, enter: fadeIn(0.02, 0.14) },
        {
          id: 'when',
          box: {
            landscape: { x: 30, y: 56, w: 34, rotate: -2 },
            portrait: { x: 50, y: 55, w: 88, rotate: -1.5 },
          },
          enter: { landscape: rise(0.04, 0.28, 8), portrait: rise(0.02, 0.18, 8) },
          exit: { portrait: floatAway(0.36, 0.44, 8) },
          drift: { landscape: { y: -1.5, rotate: -1 }, portrait: { rotate: -1 } },
        },
        {
          id: 'where',
          box: {
            landscape: { x: 70, y: 56, w: 34, rotate: 2 },
            portrait: { x: 50, y: 55, w: 88, rotate: 1.5 },
          },
          enter: { landscape: rise(0.12, 0.36, 8), portrait: rise(0.46, 0.6, 8) },
          drift: { landscape: { y: 1.5, rotate: 1 }, portrait: { rotate: 1 } },
        },
        ...petals(5),
      ],
    },
    {
      id: 'schedule',
      length: 0.9,
      perBeat: 1,
      rest: 0.2,
      camera: descend(8),
      transition: zoomThrough(1.7, 55, 0.9),
      layers: [
        {
          id: 'stem',
          box: {
            landscape: { x: 50, y: 58, w: 1, h: 64 },
            portrait: { x: 12, y: 57, w: 1, h: 66 },
          },
          enter: { preset: 'reveal-down', from: 0, to: 0.2, ease: 'out' },
        },
        { id: 'heading', box: head, enter: fadeIn(0, 0.08) },
        {
          id: 'items',
          box: { landscape: { x: 50, y: 58, w: 62 }, portrait: { x: 52, y: 57, w: 84 } },
          beats: { from: 0.04, to: 0.98, overlap: 0.15 },
          enter: rise(0, 0.24, 6),
          exit: floatAway(0.82, 1, 6),
        },
        ...petals(6),
      ],
    },
    {
      id: 'gallery',
      length: 1,
      // About a screen per pair of prints, so no pair is scrolled past.
      perBeat: 1.3,
      rest: 0.2,
      camera: {
        landscape: { from: { y: -6, zoom: 1.04 }, to: { y: 6, zoom: 1 }, ease: 'linear' },
        portrait: { from: { y: -4 }, to: { y: 4 }, ease: 'linear' },
      },
      transition: zoomThrough(2, 50),
      layers: [
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 9, w: 60 }, portrait: { x: 50, y: 7, w: 88 } },
          enter: fadeIn(0, 0.06),
        },
        {
          id: 'window-a',
          box: {
            landscape: { x: 32, y: 55, w: 25, aspect: 0.72 },
            portrait: { x: 36, y: 38, w: 60, aspect: 0.72, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: rise(0, 0.3, 8),
          exit: floatAway(0.74, 1, 10),
          drift: { landscape: { y: -4, rotate: -2 }, portrait: { y: -3, rotate: -2 } },
        },
        {
          id: 'window-b',
          box: {
            landscape: { x: 68, y: 52, w: 22, aspect: 0.72 },
            portrait: { x: 64, y: 70, w: 54, aspect: 0.72, fitHeight: true },
          },
          beats: { from: 0.14, to: 0.8, overlap: 0.2 },
          enter: rise(0, 0.3, 8),
          exit: floatAway(0.74, 1, 10),
          drift: { landscape: { y: 4, rotate: 2 }, portrait: { y: 3, rotate: 2 } },
        },
        // An odd photo at the end, on its own in the middle.
        {
          id: 'window-solo',
          box: {
            landscape: { x: 50, y: 55, w: 25, aspect: 0.72 },
            portrait: { x: 50, y: 52, w: 70, aspect: 0.72, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: rise(0, 0.3, 8),
          exit: floatAway(0.74, 1, 10),
        },
        ...petals(7),
      ],
    },
    {
      id: 'invitation',
      length: 1.7,
      rest: 1,
      camera: {
        landscape: { from: { zoom: 1.08, y: -4 }, to: { zoom: 1 }, ease: 'gentle' },
        portrait: { from: { zoom: 1.06, y: -3 }, to: { zoom: 1 }, ease: 'gentle' },
      },
      layers: [
        {
          id: 'garland',
          box: {
            landscape: { x: 50, y: 40, w: 40, aspect: 1 },
            portrait: { x: 50, y: 37, w: 108, aspect: 1 },
          },
          enter: bloom(0.02, 0.36, 0.4),
          drift: { rotate: 15 },
        },
        {
          id: 'reply',
          box: { landscape: { x: 50, y: 40, w: 30 }, portrait: { x: 50, y: 37, w: 74 } },
          enter: rise(0.06, 0.32),
        },
        {
          id: 'closing',
          // On phones, clear of the music button in the bottom corner, even on a short screen.
          box: { landscape: { x: 50, y: 81, w: 56 }, portrait: { x: 50, y: 76, w: 88 } },
          enter: rise(0.24, 0.5),
        },
        ...petals(8),
      ],
    },
  ],
});
