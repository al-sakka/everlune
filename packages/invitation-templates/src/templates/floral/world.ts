import { defineScrollWorld } from '@everlune/invitation-core';

/**
 * Floral — "dreamlike garden". A slow, floating walk down a garden path: the camera drifts
 * downward through every scene, foliage parts to let you in, petals fall past on the front
 * plane at their own depth, photographs open like arched windows and blossoms bloom around the
 * text. Motion is soft and rounded (gentle easing, slight rotations); hand-overs mostly rise
 * or dissolve, with one blooming zoom into the gallery.
 *
 * Coordinates are stage percentages; `portrait` boxes and motions recompose every scene for
 * phones.
 */

type Motion = {
  readonly preset:
    | 'fade'
    | 'rise'
    | 'drop'
    | 'zoom-in'
    | 'zoom-out'
    | 'slide-start'
    | 'slide-end'
    | 'reveal-up'
    | 'iris';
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

const head = { landscape: { x: 50, y: 13, w: 64 }, portrait: { x: 50, y: 10, w: 88 } } as const;

/** Descending "garden path" camera, softer on phones. */
const descend = (amount: number, zoom = 0) =>
  ({
    landscape: {
      from: { y: -amount / 2, zoom: 1 + zoom },
      to: { y: amount / 2, zoom: 1 },
      ease: 'linear',
    },
    portrait: {
      from: { y: -amount / 3, zoom: 1 + zoom },
      to: { y: amount / 3, zoom: 1 },
      ease: 'linear',
    },
  }) as const;

/**
 * Falling petals: a handful of small shapes on the front plane, each drifting down with its own
 * sway and spin. Deterministic positions (no randomness), fewer on phones.
 */
export const PETALS = 5;
const petals = (seed: number) =>
  Array.from({ length: PETALS }, (_, index) => {
    const k = (seed * 7 + index * 13) % 17;
    return {
      id: `petal-${String(index + 1)}`,
      box: {
        x: 8 + ((index * 23 + seed * 11) % 86),
        y: 18 + ((k * 9) % 60),
        w: 1.6 + (k % 3) * 0.5,
        aspect: 0.7,
      },
      ...(index >= 3 ? { hide: 'portrait' as const } : {}),
      drift: {
        landscape: {
          x: (k % 2 === 0 ? 1 : -1) * (4 + (k % 5)),
          y: 34 + (k % 4) * 8,
          rotate: 40 + (k % 6) * 8,
          ease: 'linear' as const,
        },
        portrait: {
          x: (k % 2 === 0 ? 1 : -1) * (6 + (k % 5)),
          y: 22 + (k % 4) * 5,
          rotate: 40 + (k % 6) * 8,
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
    drift: { rotate: 6, y: -2 },
  },
  {
    id: 'branch-2',
    box: {
      landscape: { x: 91, y: 12, w: 30, aspect: 1.78, rotate: -20 },
      portrait: { x: 88, y: 5, w: 62, aspect: 1.78, rotate: -24 },
    },
    exit: { preset: 'slide-end', from: 0.06, to: 0.7, ease: 'in', amount: 30 },
    drift: { rotate: -6, y: -2 },
  },
  {
    id: 'branch-3',
    box: {
      landscape: { x: 8, y: 90, w: 32, aspect: 1.78, rotate: 18 },
      portrait: { x: 12, y: 95, w: 66, aspect: 1.78, rotate: 14 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.8, ease: 'in', amount: 30 },
    drift: { rotate: -5, y: 2 },
  },
  {
    id: 'branch-4',
    box: {
      landscape: { x: 92, y: 88, w: 36, aspect: 1.78, rotate: -14 },
      portrait: { x: 88, y: 96, w: 70, aspect: 1.78, rotate: -12 },
    },
    exit: { preset: 'slide-end', from: 0.12, to: 0.8, ease: 'in', amount: 30 },
    drift: { rotate: 5, y: 2 },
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
    transition: { type: 'rise', length: 0.8, strength: 0.6 },
    layers: [
      {
        id: 'glow',
        box: withPhoto
          ? {
              landscape: { x: 33, y: 50, w: 56, aspect: 1 },
              portrait: { x: 50, y: 32, w: 150, aspect: 1 },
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
                portrait: { x: 50, y: 30, w: 62, aspect: 0.78 },
              },
              drift: { zoom: 0.06, y: -1 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 67, y: 24, w: 46 }, portrait: { x: 50, y: 59, w: 88 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 67, y: 44, w: 48 }, portrait: { x: 50, y: 69, w: 92 } },
            },
            {
              id: 'invite',
              box: { landscape: { x: 67, y: 62, w: 40 }, portrait: { x: 50, y: 79, w: 84 } },
            },
            {
              id: 'meta',
              box: { landscape: { x: 67, y: 72, w: 44 }, portrait: { x: 50, y: 87, w: 88 } },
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
                portrait: { x: 50, y: 44, w: 104, aspect: 1 },
              },
              drift: { rotate: 8, zoom: 0.04 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 50, y: 21, w: 60 }, portrait: { x: 50, y: 20, w: 86 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 50, y: 45, w: 34 }, portrait: { x: 50, y: 44, w: 76 } },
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
      box: { landscape: { x: 50, y: 56, w: 46 }, portrait: { x: 50, y: 55, w: 86 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: rise(0.08, 0.3, 7),
      exit: floatAway(0.72, 0.92, 7),
    },
    {
      id: `bud${suffix}`,
      box: {
        landscape: { x: 50, y: 32, w: 7, aspect: 1 },
        portrait: { x: 50, y: 26, w: 18, aspect: 1 },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: { preset: 'iris', from: 0, to: 0.3, ease: 'out' },
      exit: fadeOut(0.76, 0.96),
      drift: { rotate: 30 },
    },
    {
      id: `milestone${suffix}`,
      box: { landscape: { x: 50, y: 58, w: 46 }, portrait: { x: 50, y: 58, w: 86 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: rise(0.16, 0.38, 7),
      exit: floatAway(0.72, 0.92, 7),
    },
  ] as const;

/** The couple: an optional introduction inside a wreath, then two portraits opening like windows. */
const couple = (withIntro: boolean) => {
  /** Without an introduction the portraits arrive straight away. */
  const o = (t: number) =>
    withIntro ? t : Math.max(0.02, Math.round((t - 0.26) * 1.3 * 100) / 100);
  return {
    id: withIntro ? 'couple' : 'couple-brief',
    length: withIntro ? 2.6 : 2,
    rest: withIntro ? 0.62 : 0.42,
    camera: descend(6, 0.03),
    transition: { type: 'dissolve', length: 0.8 },
    layers: [
      { id: 'heading', box: head, enter: fadeIn(0.02, 0.16) },
      ...(withIntro
        ? ([
            {
              id: 'halo',
              box: {
                landscape: { x: 50, y: 52, w: 46, aspect: 1 },
                portrait: { x: 50, y: 50, w: 120, aspect: 1 },
              },
              enter: bloom(0.02, 0.2, 0.3),
              exit: { preset: 'zoom-out', from: 0.26, to: 0.38, ease: 'in', amount: 0.6 },
              drift: { rotate: 12 },
            },
            {
              id: 'intro',
              box: { landscape: { x: 50, y: 52, w: 36 }, portrait: { x: 50, y: 50, w: 74 } },
              enter: rise(0.05, 0.2),
              exit: fadeOut(0.27, 0.35),
            },
          ] as const)
        : []),
      {
        id: 'vine',
        box: { x: 50, y: 40, w: 16, aspect: 3 },
        hide: 'portrait',
        enter: { preset: 'reveal-start', from: o(0.4), to: o(0.58), ease: 'out' },
      },
      {
        id: 'photo-1',
        box: {
          landscape: { x: 29, y: 40, w: 18, aspect: 0.74 },
          portrait: { x: 50, y: 33, w: 56, aspect: 0.76 },
        },
        enter: {
          landscape: { preset: 'reveal-up', from: o(0.32), to: o(0.5), ease: 'out' },
          portrait: { preset: 'reveal-up', from: o(0.32), to: o(0.44), ease: 'out' },
        },
        exit: { portrait: { preset: 'reveal-up', from: o(0.6), to: o(0.68), ease: 'in' } },
        drift: { landscape: { y: -2, rotate: -1.5 }, portrait: { zoom: 0.03 } },
      },
      {
        id: 'about-1',
        box: { landscape: { x: 29, y: 77, w: 30 }, portrait: { x: 50, y: 74, w: 88 } },
        enter: { landscape: rise(o(0.38), o(0.54)), portrait: rise(o(0.36), o(0.48)) },
        exit: { portrait: floatAway(o(0.6), o(0.68)) },
      },
      {
        id: 'photo-2',
        box: {
          landscape: { x: 71, y: 40, w: 18, aspect: 0.74 },
          portrait: { x: 50, y: 33, w: 56, aspect: 0.76 },
        },
        enter: {
          landscape: { preset: 'reveal-up', from: o(0.36), to: o(0.54), ease: 'out' },
          portrait: { preset: 'reveal-up', from: o(0.68), to: o(0.8), ease: 'out' },
        },
        drift: { landscape: { y: 2, rotate: 1.5 }, portrait: { zoom: 0.03 } },
      },
      {
        id: 'about-2',
        box: { landscape: { x: 71, y: 77, w: 30 }, portrait: { x: 50, y: 74, w: 88 } },
        enter: { landscape: rise(o(0.42), o(0.58)), portrait: rise(o(0.72), o(0.84)) },
      },
      ...petals(2),
    ],
  } as const;
};

export const floralWorld = defineScrollWorld({
  id: 'floral',
  version: '2.0.0',
  settings: { depth: { back: 0.5, mid: 1, front: 1.8 } },
  scenes: [
    opening(false),
    opening(true),
    couple(true),
    couple(false),
    {
      id: 'story',
      length: 1,
      perBeat: 1,
      rest: 0.14,
      camera: {
        landscape: { from: { y: -10 }, to: { y: 10 }, ease: 'linear' },
        portrait: { from: { y: -8 }, to: { y: 8 }, ease: 'linear' },
      },
      transition: { type: 'rise', length: 0.8, strength: 0.6 },
      layers: [
        {
          id: 'path',
          box: {
            landscape: { x: 15, y: 50, w: 22, h: 150 },
            portrait: { x: 10, y: 50, w: 40, h: 150 },
          },
        },
        { id: 'heading', box: head, enter: fadeIn(0, 0.06) },
        ...storyLayers({ from: 0.05, to: 0.52 }, { from: 0.5, to: 0.98 }, ''),
        ...storyLayers({ from: 0.05, to: 0.98 }, { from: 0.05, to: 0.98 }, '-solo'),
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
      transition: { type: 'dissolve', length: 0.8 },
      layers: [
        {
          id: 'ring',
          box: {
            landscape: { x: 50, y: 52, w: 44, aspect: 1 },
            portrait: { x: 50, y: 50, w: 112, aspect: 1 },
          },
          enter: bloom(0.02, 0.3, 0.35),
          drift: { rotate: 24 },
        },
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 30, w: 60 }, portrait: { x: 50, y: 30, w: 86 } },
          enter: fadeIn(0.04, 0.2),
        },
        {
          id: 'timer',
          box: { landscape: { x: 50, y: 53, w: 60 }, portrait: { x: 50, y: 51, w: 92 } },
          enter: bloom(0.1, 0.34, 0.15),
        },
        {
          id: 'date',
          box: { landscape: { x: 50, y: 72, w: 60 }, portrait: { x: 50, y: 69, w: 86 } },
          enter: fadeIn(0.24, 0.4),
        },
        ...petals(4),
      ],
    },
    {
      id: 'celebration',
      length: 2.3,
      rest: 0.56,
      camera: descend(5),
      transition: { type: 'rise', length: 0.8, strength: 0.6 },
      layers: [
        { id: 'heading', box: head, enter: fadeIn(0.02, 0.14) },
        {
          id: 'when',
          box: {
            landscape: { x: 30, y: 56, w: 34, rotate: -2 },
            portrait: { x: 50, y: 55, w: 88, rotate: -1.5 },
          },
          enter: { landscape: rise(0.04, 0.28, 8), portrait: rise(0.02, 0.18, 8) },
          exit: { portrait: floatAway(0.42, 0.5, 8) },
          drift: { landscape: { y: -1.5, rotate: -1 }, portrait: { rotate: -1 } },
        },
        {
          id: 'where',
          box: {
            landscape: { x: 70, y: 56, w: 34, rotate: 2 },
            portrait: { x: 50, y: 55, w: 88, rotate: 1.5 },
          },
          enter: { landscape: rise(0.12, 0.36, 8), portrait: rise(0.5, 0.66, 8) },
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
      transition: { type: 'zoom', length: 0.9, strength: 1.6, origin: { x: 50, y: 55 } },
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
      perBeat: 0.6,
      rest: 0.2,
      camera: {
        landscape: { from: { y: -6, zoom: 1.04 }, to: { y: 6, zoom: 1 }, ease: 'linear' },
        portrait: { from: { y: -4 }, to: { y: 4 }, ease: 'linear' },
      },
      transition: { type: 'rise', length: 0.8, strength: 0.6 },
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
            portrait: { x: 36, y: 38, w: 60, aspect: 0.72 },
          },
          beats: { from: 0.02, to: 0.9, overlap: 0.2 },
          enter: { preset: 'reveal-up', from: 0, to: 0.3, ease: 'out' },
          exit: floatAway(0.74, 1, 10),
          drift: { landscape: { y: -4, rotate: -2 }, portrait: { y: -3, rotate: -2 } },
        },
        {
          id: 'window-b',
          box: {
            landscape: { x: 68, y: 52, w: 22, aspect: 0.72 },
            portrait: { x: 64, y: 70, w: 54, aspect: 0.72 },
          },
          beats: { from: 0.1, to: 0.98, overlap: 0.2 },
          enter: { preset: 'reveal-up', from: 0, to: 0.3, ease: 'out' },
          exit: floatAway(0.74, 1, 10),
          drift: { landscape: { y: 4, rotate: 2 }, portrait: { y: 3, rotate: 2 } },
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
          drift: { rotate: 10 },
        },
        {
          id: 'reply',
          box: { landscape: { x: 50, y: 40, w: 30 }, portrait: { x: 50, y: 37, w: 74 } },
          enter: rise(0.06, 0.32),
        },
        {
          id: 'closing',
          box: { landscape: { x: 50, y: 85, w: 56 }, portrait: { x: 50, y: 81, w: 88 } },
          enter: rise(0.24, 0.5),
        },
        ...petals(8),
      ],
    },
  ],
});
