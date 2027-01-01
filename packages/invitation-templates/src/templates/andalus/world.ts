import { defineScrollWorld } from '@everlune/invitation-core';

/**
 * Andalus — "through the arches". The camera walks forward through a palace: every hand-over
 * passes through a doorway at the scene's focal point, ornaments unfold like a turned rosette and
 * photographs are raised into their arches while lanterns swing overhead.
 *
 * Coordinates are stage percentages; `portrait` boxes and motions recompose every scene for
 * phones. Scene ids, sections, beats and pacing follow the shared invitation narrative.
 */

type Motion = {
  readonly preset: 'fade' | 'rise' | 'zoom-in' | 'zoom-out' | 'reveal-up';
  readonly from: number;
  readonly to: number;
  readonly ease?: 'gentle' | 'out' | 'in' | 'cinematic' | 'linear' | 'linger';
  readonly amount?: number;
};

const glow = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'gentle' });
const step = (from: number, to: number): Motion => ({
  preset: 'rise',
  from,
  to,
  ease: 'out',
  amount: 4,
});
/** What has been passed grows and is gone, as things do when one walks by them. */
const walkPast = (from: number, to: number): Motion => ({
  preset: 'zoom-out',
  from,
  to,
  ease: 'in',
  amount: 0.3,
});
/**
 * Photographs rise into their arches from the threshold up. No drift with it: the
 * reveal clips to the resting box, so a drifting picture would lose an edge of its frame.
 */
const raise = (from: number, to: number): Motion => ({
  preset: 'reveal-up',
  from,
  to,
  ease: 'gentle',
});
const unfold = (from: number, to: number): Motion => ({
  preset: 'zoom-in',
  from,
  to,
  ease: 'out',
  amount: 0.6,
});
const doorway = (from: number, to: number): Motion => ({
  preset: 'zoom-in',
  from,
  to,
  ease: 'out',
  amount: 0.22,
});
const dim = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'in' });

/** Walking on through the archway at the scene's focal point, `y` percent down. */
const through = (strength: number, y: number, length = 0.8) =>
  ({ type: 'zoom', length, strength, origin: { x: 50, y } }) as const;

const head = { landscape: { x: 50, y: 13, w: 64 }, portrait: { x: 50, y: 10, w: 88 } } as const;

/** Steady steps forward, with the slightest look up. */
const advance = (amount: number, zoom = 0.05) =>
  ({
    from: { zoom: 1, y: amount / 2 },
    to: { zoom: 1 + zoom, y: -amount / 2 },
    ease: 'linear',
  }) as const;

/** Points of lamplight rising through the side margins. Deterministic positions. */
export const EMBERS = 5;
const embers = (seed: number) =>
  Array.from({ length: EMBERS }, (_, index) => {
    const k = (seed * 5 + index * 7) % 19;
    const x = (index + seed) % 2 === 0 ? 2 + (k % 5) : 98 - (k % 5);
    const y = 30 + ((k * 7) % 56);
    return {
      id: `mote-${String(index + 1)}`,
      box: {
        landscape: { x, y, w: 1 + (k % 3) * 0.4, aspect: 1 },
        portrait: { x, y, w: 2.4 + (k % 3) * 0.8, aspect: 1 },
      },
      drift: { x: k % 2 === 0 ? 1 : -1, y: -18 - (k % 4) * 6, ease: 'linear' as const },
    };
  });

/** Two lanterns hung from above and two rosettes set in the floor; all part as the guest enters. */
const corners = [
  {
    id: 'corner-1',
    box: {
      landscape: { x: 7, y: 17, w: 7.5, aspect: 0.43 },
      portrait: { x: 11, y: 10, w: 16, aspect: 0.43 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.75, ease: 'in', amount: 24 },
  },
  {
    id: 'corner-2',
    box: {
      landscape: { x: 93, y: 13, w: 7.5, aspect: 0.43 },
      portrait: { x: 89, y: 7.5, w: 16, aspect: 0.43 },
    },
    exit: { preset: 'slide-end', from: 0.08, to: 0.7, ease: 'in', amount: 24 },
  },
  {
    id: 'corner-3',
    box: {
      landscape: { x: 2, y: 98, w: 24, aspect: 1 },
      portrait: { x: 3, y: 99, w: 50, aspect: 1 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.8, ease: 'in', amount: 30 },
    drift: { rotate: 12 },
  },
  {
    id: 'corner-4',
    box: {
      landscape: { x: 98, y: 98, w: 24, aspect: 1 },
      portrait: { x: 97, y: 99, w: 50, aspect: 1 },
    },
    exit: { preset: 'slide-end', from: 0.12, to: 0.8, ease: 'in', amount: 30 },
    drift: { rotate: -12 },
  },
] as const;

const opening = (withPhoto: boolean) =>
  ({
    id: withPhoto ? 'opening-photo' : 'opening',
    length: 1.7,
    rest: 0,
    camera: { from: { zoom: 1 }, to: { zoom: 1.14 }, ease: 'linear' },
    transition: through(2.6, 40),
    layers: [
      {
        id: 'glow',
        box: withPhoto
          ? {
              landscape: { x: 32, y: 50, w: 62, aspect: 1 },
              portrait: { x: 50, y: 27, w: 150, aspect: 1 },
            }
          : {
              landscape: { x: 50, y: 48, w: 62, aspect: 1 },
              portrait: { x: 50, y: 46, w: 160, aspect: 1 },
            },
        drift: { zoom: 0.12 },
      },
      ...corners,
      ...(withPhoto
        ? ([
            {
              id: 'portrait',
              box: {
                landscape: { x: 32, y: 51, w: 31, aspect: 0.76 },
                portrait: { x: 50, y: 27, w: 58, aspect: 0.76, fitHeight: true },
              },
              drift: { zoom: 0.04 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 68, y: 25, w: 42 }, portrait: { x: 50, y: 50, w: 88 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 68, y: 44, w: 44 }, portrait: { x: 50, y: 62, w: 92 } },
            },
            {
              id: 'invite',
              box: { landscape: { x: 68, y: 62, w: 38 }, portrait: { x: 50, y: 74, w: 82 } },
            },
            {
              id: 'meta',
              box: { landscape: { x: 68, y: 72, w: 42 }, portrait: { x: 50, y: 82.5, w: 84 } },
            },
            {
              id: 'tagline',
              box: { landscape: { x: 68, y: 82, w: 40 }, portrait: { x: 50, y: 94, w: 80 } },
              hide: 'portrait',
            },
          ] as const)
        : ([
            {
              id: 'crest',
              box: {
                landscape: { x: 50, y: 43.5, w: 30, aspect: 1 },
                portrait: { x: 50, y: 43, w: 94, aspect: 1, fitHeight: true },
              },
              drift: { rotate: 12 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 50, y: 12, w: 60 }, portrait: { x: 50, y: 17, w: 86 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 50, y: 45, w: 30 }, portrait: { x: 50, y: 44, w: 72 } },
            },
            {
              id: 'invite',
              box: { landscape: { x: 50, y: 75, w: 50 }, portrait: { x: 50, y: 67.5, w: 84 } },
            },
            {
              id: 'meta',
              box: { landscape: { x: 50, y: 82, w: 60 }, portrait: { x: 50, y: 78.5, w: 88 } },
            },
            {
              id: 'tagline',
              box: { landscape: { x: 50, y: 88.5, w: 54 }, portrait: { x: 50, y: 89, w: 86 } },
            },
          ] as const)),
      ...embers(1),
    ],
  }) as const;

/** Story beats: paragraph pages then milestones, each owning part of the scene. */
const storyLayers = (
  paragraphs: { from: number; to: number },
  milestones: { from: number; to: number },
  suffix: string,
) =>
  [
    {
      id: `para${suffix}`,
      box: { landscape: { x: 50, y: 56, w: 48 }, portrait: { x: 50, y: 50, w: 76 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: step(0.08, 0.3),
      exit: walkPast(0.72, 0.92),
    },
    {
      id: `mark${suffix}`,
      box: {
        landscape: { x: 50, y: 33, w: 7, aspect: 1 },
        portrait: { x: 50, y: 36, w: 32, aspect: 1 },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: unfold(0, 0.3),
      exit: dim(0.76, 0.96),
      drift: { rotate: 22 },
    },
    {
      id: `milestone${suffix}`,
      box: { landscape: { x: 50, y: 58, w: 46 }, portrait: { x: 50, y: 60, w: 74 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: step(0.16, 0.38),
      exit: walkPast(0.72, 0.92),
    },
    // A milestone with a photo: the picture beside (landscape) or above (portrait) its text,
    // in the same beat slot as a plain milestone.
    {
      id: `snap${suffix}`,
      box: {
        landscape: { x: 32, y: 56, w: 23, aspect: 0.78 },
        portrait: { x: 50, y: 39, w: 56, aspect: 0.8, fitHeight: true },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: raise(0.04, 0.32),
      exit: walkPast(0.72, 0.94),
    },
    {
      id: `moment${suffix}`,
      box: { landscape: { x: 66, y: 56, w: 36 }, portrait: { x: 50, y: 71, w: 72 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: step(0.16, 0.38),
      exit: walkPast(0.72, 0.92),
    },
  ] as const;

/**
 * The couple as children, with the paragraphs beneath on phones (beside on wider screens). It
 * stays while the paragraphs play and, when moments follow, leaves just before the first one.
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
        landscape: { x: 30, y: 55, w: 32, aspect: 1.1 },
        portrait: { x: 50, y: 35, w: 76, aspect: 1.1, fitHeight: true },
      },
      enter: raise(0.02, paragraphs.from + 0.05),
      ...(leaves ? { exit: walkPast(paragraphs.to - 0.06, paragraphs.to - 0.015) } : {}),
    },
    {
      id: `para-under${suffix}`,
      box: { landscape: { x: 69, y: 54, w: 38 }, portrait: { x: 50, y: 73, w: 72 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: step(0.08, 0.3),
      exit: walkPast(0.72, 0.92),
    },
  ] as const;

/** The couple: an optional introduction inside the ornament, then two portraits, in turn. */
const couple = (withIntro: boolean) => {
  /** Without an introduction the portraits arrive straight away. */
  const o = (t: number) =>
    withIntro ? t : Math.max(0.02, Math.round((t - 0.26) * 1.3 * 100) / 100);
  return {
    id: withIntro ? 'couple' : 'couple-brief',
    // On phones the introduction and each partner get about a screen of scroll of their own.
    length: withIntro ? 4.2 : 3.4,
    rest: withIntro ? 0.78 : 0.66,
    camera: advance(3, 0.03),
    transition: through(2, 46),
    layers: [
      { id: 'heading', box: head, enter: glow(0.02, 0.16) },
      ...(withIntro
        ? ([
            {
              id: 'halo',
              // The introduction sits inside the ornament's clear centre.
              box: {
                landscape: { x: 50, y: 53, w: 38, aspect: 1 },
                portrait: { x: 50, y: 50, w: 104, aspect: 1 },
              },
              enter: unfold(0.02, 0.2),
              exit: { preset: 'zoom-out', from: 0.3, to: 0.4, ease: 'in', amount: 0.9 },
              drift: { rotate: 14 },
            },
            {
              id: 'intro',
              box: { landscape: { x: 50, y: 53, w: 20 }, portrait: { x: 50, y: 50, w: 54 } },
              enter: step(0.05, 0.22),
              exit: dim(0.3, 0.36),
            },
          ] as const)
        : []),
      {
        id: 'link',
        box: { x: 50, y: 40, w: 16, aspect: 3 },
        hide: 'portrait',
        enter: { preset: 'reveal-start', from: o(0.44), to: o(0.6), ease: 'out' },
      },
      {
        id: 'photo-1',
        box: {
          landscape: { x: 28, y: 43, w: 20, aspect: 0.74 },
          portrait: { x: 50, y: 36.5, w: 60, aspect: 0.76, fitHeight: true },
        },
        enter: {
          landscape: raise(o(0.36), o(0.52)),
          portrait: raise(o(0.33), o(0.41)),
        },
        exit: { portrait: walkPast(o(0.55), o(0.61)) },
      },
      {
        id: 'about-1',
        box: { landscape: { x: 28, y: 82, w: 32 }, portrait: { x: 50, y: 71, w: 88 } },
        enter: { landscape: step(o(0.4), o(0.54)), portrait: step(o(0.35), o(0.43)) },
        exit: { portrait: walkPast(o(0.55), o(0.61)) },
      },
      {
        id: 'photo-2',
        box: {
          landscape: { x: 72, y: 43, w: 20, aspect: 0.74 },
          portrait: { x: 50, y: 36.5, w: 60, aspect: 0.76, fitHeight: true },
        },
        enter: {
          landscape: raise(o(0.4), o(0.56)),
          portrait: raise(o(0.6), o(0.68)),
        },
      },
      {
        id: 'about-2',
        box: { landscape: { x: 72, y: 82, w: 32 }, portrait: { x: 50, y: 71, w: 88 } },
        enter: { landscape: step(o(0.44), o(0.58)), portrait: step(o(0.62), o(0.7)) },
      },
      ...embers(2),
    ],
  } as const;
};

export const andalusWorld = defineScrollWorld({
  id: 'andalus',
  version: '1.0.0',
  settings: { depth: { back: 0.4, mid: 1, front: 2.4 } },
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
      camera: { from: { y: -7 }, to: { y: 7 }, ease: 'linear' },
      transition: through(2.2, 50),
      layers: [
        // In the margin: the captions never cross it.
        {
          id: 'path',
          box: {
            landscape: { x: 9, y: 50, w: 14, h: 150 },
            portrait: { x: 0, y: 50, w: 22, h: 150 },
          },
        },
        { id: 'heading', box: head, enter: glow(0, 0.06) },
        // Paragraphs are few, moments and milestones many: share the scene so beats pace evenly.
        ...storyLayers({ from: 0.05, to: 0.36 }, { from: 0.34, to: 0.9 }, ''),
        ...storyLayers({ from: 0.05, to: 0.88 }, { from: 0.05, to: 0.88 }, '-solo'),
        ...childhoodLayers({ from: 0.05, to: 0.36 }, '', true),
        ...childhoodLayers({ from: 0.05, to: 0.88 }, '-solo', false),
        ...embers(3),
      ],
    },
    {
      id: 'countdown',
      length: 1.6,
      rest: 0.5,
      camera: { from: { zoom: 0.94 }, to: { zoom: 1.04 }, ease: 'linear' },
      transition: through(3.2, 50),
      layers: [
        // The timer sits inside the dial's clear centre; heading above it and date below.
        {
          id: 'dial',
          box: {
            landscape: { x: 50, y: 50, w: 38, aspect: 1 },
            portrait: { x: 50, y: 50, w: 100, aspect: 1 },
          },
          enter: unfold(0.02, 0.3),
          drift: { rotate: 36 },
        },
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 9, w: 60 }, portrait: { x: 50, y: 15, w: 86 } },
          enter: glow(0.04, 0.2),
        },
        {
          id: 'timer',
          box: { landscape: { x: 50, y: 50, w: 26 }, portrait: { x: 50, y: 50, w: 70 } },
          enter: doorway(0.1, 0.34),
        },
        {
          id: 'date',
          box: { landscape: { x: 50, y: 91, w: 60 }, portrait: { x: 50, y: 84, w: 86 } },
          enter: glow(0.24, 0.4),
        },
        ...embers(4),
      ],
    },
    {
      id: 'celebration',
      // On phones the date and the venue arrive in turn, each with about a screen of its own.
      length: 3.6,
      rest: 0.62,
      camera: advance(3, 0.02),
      transition: through(2, 56),
      layers: [
        { id: 'heading', box: head, enter: glow(0.02, 0.14) },
        {
          id: 'when',
          box: { landscape: { x: 30, y: 56, w: 34 }, portrait: { x: 50, y: 55, w: 88 } },
          enter: { landscape: doorway(0.04, 0.28), portrait: doorway(0.02, 0.18) },
          exit: { portrait: walkPast(0.36, 0.44) },
          drift: { landscape: { y: -1.5 }, portrait: {} },
        },
        {
          id: 'where',
          box: { landscape: { x: 70, y: 56, w: 34 }, portrait: { x: 50, y: 55, w: 88 } },
          enter: { landscape: doorway(0.12, 0.36), portrait: doorway(0.46, 0.6) },
          drift: { landscape: { y: 1.5 }, portrait: {} },
        },
        ...embers(5),
      ],
    },
    {
      id: 'schedule',
      length: 0.9,
      perBeat: 1,
      rest: 0.2,
      camera: advance(4, 0.02),
      transition: through(1.8, 55, 0.9),
      layers: [
        {
          id: 'stem',
          box: { landscape: { x: 50, y: 58, w: 1, h: 64 }, portrait: { x: 9, y: 57, w: 1, h: 66 } },
          enter: { preset: 'reveal-down', from: 0, to: 0.2, ease: 'out' },
        },
        { id: 'heading', box: head, enter: glow(0, 0.08) },
        {
          id: 'items',
          box: { landscape: { x: 50, y: 58, w: 62 }, portrait: { x: 54, y: 57, w: 78 } },
          beats: { from: 0.04, to: 0.98, overlap: 0.15 },
          enter: step(0, 0.24),
          exit: walkPast(0.82, 1),
        },
        ...embers(6),
      ],
    },
    {
      id: 'gallery',
      length: 1,
      // About a screen per pair of photographs, so no pair is scrolled past.
      perBeat: 1.3,
      rest: 0.2,
      camera: advance(4, 0.03),
      transition: through(2.2, 50),
      layers: [
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 9, w: 60 }, portrait: { x: 50, y: 7, w: 88 } },
          enter: glow(0, 0.06),
        },
        {
          id: 'window-a',
          box: {
            landscape: { x: 31, y: 56, w: 25, aspect: 0.72 },
            portrait: { x: 31, y: 36, w: 52, aspect: 0.72, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: raise(0, 0.3),
          exit: walkPast(0.74, 1),
        },
        {
          id: 'window-b',
          box: {
            landscape: { x: 69, y: 56, w: 25, aspect: 0.72 },
            portrait: { x: 69, y: 71, w: 52, aspect: 0.72, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          // Starts a moment after its pair and ends with it: the pair shares one scroll stop.
          enter: raise(0.06, 0.3),
          exit: walkPast(0.74, 1),
        },
        // An odd photo at the end, on its own in the middle.
        {
          id: 'window-solo',
          box: {
            landscape: { x: 50, y: 56, w: 25, aspect: 0.72 },
            portrait: { x: 50, y: 52, w: 70, aspect: 0.72, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: raise(0, 0.3),
          exit: walkPast(0.74, 1),
        },
        ...embers(7),
      ],
    },
    {
      id: 'invitation',
      length: 1.7,
      rest: 1,
      camera: { from: { zoom: 0.94 }, to: { zoom: 1 }, ease: 'gentle' },
      layers: [
        {
          id: 'aura',
          box: {
            landscape: { x: 50, y: 38, w: 36, aspect: 1 },
            portrait: { x: 50, y: 37, w: 130, aspect: 1 },
          },
          enter: unfold(0.02, 0.36),
          drift: { rotate: 15 },
        },
        {
          id: 'reply',
          box: { landscape: { x: 50, y: 38, w: 27 }, portrait: { x: 50, y: 37, w: 74 } },
          enter: step(0.06, 0.32),
        },
        // On phones, clear of the music button in the bottom corner, even on a short screen.
        {
          id: 'closing',
          box: { landscape: { x: 50, y: 82, w: 56 }, portrait: { x: 50, y: 76, w: 88 } },
          enter: step(0.24, 0.5),
        },
        ...embers(8),
      ],
    },
  ],
});
