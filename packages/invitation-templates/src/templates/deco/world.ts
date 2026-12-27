import { defineScrollWorld } from '@everlune/invitation-core';

/**
 * Deco — "going up". Machine-age precision: straight lines, no sway. Photographs are unveiled
 * by rising shutters, cards slide in like doors from either side, and scenes pan past or are
 * lifted away floor by floor.
 *
 * Coordinates are stage percentages; `portrait` boxes and motions recompose every scene for
 * phones. Scene ids, sections, beats and pacing follow the shared invitation narrative.
 */

type Motion = {
  readonly preset:
    | 'fade'
    | 'rise'
    | 'drop'
    | 'slide-start'
    | 'slide-end'
    | 'zoom-in'
    | 'reveal-up'
    | 'reveal-down';
  readonly from: number;
  readonly to: number;
  readonly ease?: 'gentle' | 'out' | 'in' | 'cinematic' | 'linear' | 'linger';
  readonly amount?: number;
};

const light = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'gentle' });
const lift = (from: number, to: number): Motion => ({
  preset: 'rise',
  from,
  to,
  ease: 'cinematic',
  amount: 5,
});
const nextFloor = (from: number, to: number): Motion => ({
  preset: 'drop',
  from,
  to,
  ease: 'cinematic',
  amount: 9,
});
/**
 * Shutters rising (or falling) off a photograph. No drift with it: the
 * reveal clips to the resting box, so a drifting picture would lose an edge of its frame.
 */
const shutterUp = (from: number, to: number): Motion => ({
  preset: 'reveal-up',
  from,
  to,
  ease: 'cinematic',
});
const shutterDown = (from: number, to: number): Motion => ({
  preset: 'reveal-down',
  from,
  to,
  ease: 'cinematic',
});
/** Cards arriving like sliding doors, one from each side. */
const doorStart = (from: number, to: number): Motion => ({
  preset: 'slide-start',
  from,
  to,
  ease: 'cinematic',
  amount: 22,
});
const doorEnd = (from: number, to: number): Motion => ({
  preset: 'slide-end',
  from,
  to,
  ease: 'cinematic',
  amount: 22,
});
const ignite = (from: number, to: number): Motion => ({
  preset: 'zoom-in',
  from,
  to,
  ease: 'out',
  amount: 0.45,
});
const lightsOut = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'in' });

/** The next room slides in from the side… */
const along = { type: 'pan', length: 0.8 } as const;
/** …or the lift carries the whole floor away. */
const upstairs = { type: 'rise', length: 0.8 } as const;
/** Straight through the clock face. */
const through = (strength: number, y: number) =>
  ({ type: 'zoom', length: 0.8, strength, origin: { x: 50, y } }) as const;

const head = { landscape: { x: 50, y: 13, w: 64 }, portrait: { x: 50, y: 10, w: 88 } } as const;

/** A level, vertical glide: no rotation, no sway. */
const glide = (amount: number) =>
  ({ from: { y: -amount / 2 }, to: { y: amount / 2 }, ease: 'linear' }) as const;

/** Gilt diamonds falling dead straight down the side margins. Deterministic positions. */
export const DIAMONDS = 4;
const diamonds = (seed: number) =>
  Array.from({ length: DIAMONDS }, (_, index) => {
    const k = (seed * 3 + index * 7) % 13;
    const x = (index + seed) % 2 === 0 ? 2.5 : 97.5;
    const y = 14 + ((k * 11) % 64);
    return {
      id: `mote-${String(index + 1)}`,
      box: {
        landscape: { x, y, w: 1 + (k % 2) * 0.4, aspect: 0.6 },
        portrait: { x, y, w: 2 + (k % 2) * 0.6, aspect: 0.6 },
      },
      drift: { y: 26 + (k % 4) * 6, ease: 'linear' as const },
    };
  });

/** Stepped brackets that frame the opening, then draw back into their corners. */
const corners = [
  {
    id: 'corner-1',
    box: {
      landscape: { x: 7, y: 12, w: 10, aspect: 1 },
      portrait: { x: 13, y: 6.5, w: 22, aspect: 1 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.7, ease: 'in', amount: 24 },
  },
  {
    id: 'corner-2',
    box: {
      landscape: { x: 93, y: 12, w: 10, aspect: 1 },
      portrait: { x: 87, y: 6.5, w: 22, aspect: 1 },
    },
    exit: { preset: 'slide-end', from: 0.1, to: 0.7, ease: 'in', amount: 24 },
  },
  {
    id: 'corner-3',
    box: {
      landscape: { x: 93, y: 88, w: 10, aspect: 1 },
      portrait: { x: 87, y: 93.5, w: 22, aspect: 1 },
    },
    exit: { preset: 'slide-end', from: 0.1, to: 0.7, ease: 'in', amount: 24 },
  },
  {
    id: 'corner-4',
    box: {
      landscape: { x: 7, y: 88, w: 10, aspect: 1 },
      portrait: { x: 13, y: 93.5, w: 22, aspect: 1 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.7, ease: 'in', amount: 24 },
  },
] as const;

const opening = (withPhoto: boolean) =>
  ({
    id: withPhoto ? 'opening-photo' : 'opening',
    length: 1.7,
    rest: 0,
    camera: { from: { zoom: 1 }, to: { zoom: 1.06, y: 3 }, ease: 'linear' },
    transition: upstairs,
    layers: [
      {
        id: 'glow',
        box: withPhoto
          ? {
              landscape: { x: 69, y: 50, w: 74, aspect: 1 },
              portrait: { x: 50, y: 28, w: 170, aspect: 1 },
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
                landscape: { x: 69, y: 50, w: 26, aspect: 0.74 },
                portrait: { x: 50, y: 28, w: 56, aspect: 0.8, fitHeight: true },
              },
              drift: { zoom: 0.03 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 30, y: 24, w: 46 }, portrait: { x: 50, y: 50, w: 88 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 30, y: 44, w: 50 }, portrait: { x: 50, y: 62, w: 94 } },
            },
            {
              id: 'invite',
              box: { landscape: { x: 30, y: 63, w: 38 }, portrait: { x: 50, y: 74, w: 80 } },
            },
            {
              id: 'meta',
              box: { landscape: { x: 30, y: 74, w: 44 }, portrait: { x: 50, y: 82.5, w: 80 } },
            },
            {
              id: 'tagline',
              box: { landscape: { x: 30, y: 84, w: 40 }, portrait: { x: 50, y: 94, w: 70 } },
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
              drift: { rotate: 15 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 50, y: 12, w: 60 }, portrait: { x: 50, y: 17, w: 86 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 50, y: 43.5, w: 28 }, portrait: { x: 50, y: 43, w: 68 } },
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
      ...diamonds(1),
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
      box: { landscape: { x: 50, y: 56, w: 50 }, portrait: { x: 50, y: 50, w: 78 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: lift(0.08, 0.3),
      exit: nextFloor(0.72, 0.92),
    },
    {
      id: `mark${suffix}`,
      box: {
        landscape: { x: 50, y: 33, w: 8, aspect: 1 },
        portrait: { x: 50, y: 34, w: 24, aspect: 1 },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: shutterUp(0, 0.3),
      exit: lightsOut(0.76, 0.96),
    },
    {
      id: `milestone${suffix}`,
      box: { landscape: { x: 50, y: 58, w: 46 }, portrait: { x: 50, y: 54, w: 76 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: lift(0.16, 0.38),
      exit: nextFloor(0.72, 0.92),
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
      enter: shutterUp(0.04, 0.32),
      exit: nextFloor(0.72, 0.94),
    },
    {
      id: `moment${suffix}`,
      box: { landscape: { x: 66, y: 56, w: 36 }, portrait: { x: 50, y: 71, w: 72 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: lift(0.16, 0.38),
      exit: nextFloor(0.72, 0.92),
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
        landscape: { x: 30, y: 54, w: 30, aspect: 1.1 },
        portrait: { x: 50, y: 35, w: 72, aspect: 1.1, fitHeight: true },
      },
      enter: shutterUp(0.02, paragraphs.from + 0.05),
      ...(leaves ? { exit: nextFloor(paragraphs.to - 0.06, paragraphs.to - 0.015) } : {}),
    },
    {
      id: `para-under${suffix}`,
      box: { landscape: { x: 69, y: 54, w: 38 }, portrait: { x: 50, y: 73, w: 72 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: lift(0.08, 0.3),
      exit: nextFloor(0.72, 0.92),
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
    camera: glide(5),
    transition: along,
    layers: [
      { id: 'heading', box: head, enter: light(0.02, 0.16) },
      ...(withIntro
        ? ([
            {
              id: 'halo',
              // The introduction sits inside the ornament's clear centre.
              box: {
                landscape: { x: 50, y: 53, w: 36, aspect: 1 },
                portrait: { x: 50, y: 50, w: 96, aspect: 1 },
              },
              enter: ignite(0.02, 0.2),
              exit: { preset: 'zoom-out', from: 0.3, to: 0.4, ease: 'in', amount: 0.5 },
              drift: { rotate: 15 },
            },
            {
              id: 'intro',
              box: { landscape: { x: 50, y: 53, w: 20 }, portrait: { x: 50, y: 50, w: 54 } },
              enter: lift(0.05, 0.22),
              exit: lightsOut(0.3, 0.36),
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
          landscape: { x: 27, y: 42, w: 19, aspect: 0.78 },
          portrait: { x: 50, y: 36, w: 58, aspect: 0.8, fitHeight: true },
        },
        enter: {
          landscape: shutterUp(o(0.36), o(0.52)),
          portrait: shutterUp(o(0.33), o(0.41)),
        },
        exit: { portrait: nextFloor(o(0.55), o(0.61)) },
      },
      {
        id: 'about-1',
        box: { landscape: { x: 27, y: 80, w: 32 }, portrait: { x: 50, y: 70, w: 88 } },
        enter: { landscape: lift(o(0.4), o(0.54)), portrait: lift(o(0.35), o(0.43)) },
        exit: { portrait: nextFloor(o(0.55), o(0.61)) },
      },
      {
        id: 'photo-2',
        box: {
          landscape: { x: 73, y: 42, w: 19, aspect: 0.78 },
          portrait: { x: 50, y: 36, w: 58, aspect: 0.8, fitHeight: true },
        },
        enter: {
          landscape: shutterDown(o(0.4), o(0.56)),
          portrait: shutterDown(o(0.6), o(0.68)),
        },
      },
      {
        id: 'about-2',
        box: { landscape: { x: 73, y: 80, w: 32 }, portrait: { x: 50, y: 70, w: 88 } },
        enter: { landscape: lift(o(0.44), o(0.58)), portrait: lift(o(0.62), o(0.7)) },
      },
      ...diamonds(2),
    ],
  } as const;
};

export const decoWorld = defineScrollWorld({
  id: 'deco',
  version: '1.0.0',
  settings: { depth: { back: 0.4, mid: 1, front: 2 } },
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
      camera: glide(12),
      transition: upstairs,
      layers: [
        // In the margin: the captions never cross it.
        {
          id: 'path',
          box: {
            landscape: { x: 15, y: 50, w: 22, h: 150 },
            portrait: { x: 0, y: 50, w: 40, h: 150 },
          },
        },
        { id: 'heading', box: head, enter: light(0, 0.06) },
        // Paragraphs are few, moments and milestones many: share the scene so beats pace evenly.
        ...storyLayers({ from: 0.05, to: 0.36 }, { from: 0.34, to: 0.9 }, ''),
        ...storyLayers({ from: 0.05, to: 0.88 }, { from: 0.05, to: 0.88 }, '-solo'),
        ...childhoodLayers({ from: 0.05, to: 0.36 }, '', true),
        ...childhoodLayers({ from: 0.05, to: 0.88 }, '-solo', false),
        ...diamonds(3),
      ],
    },
    {
      id: 'countdown',
      length: 1.6,
      rest: 0.5,
      camera: { from: { zoom: 1.1 }, to: { zoom: 1 }, ease: 'gentle' },
      transition: through(2.8, 50),
      layers: [
        // The timer sits inside the dial's clear centre; heading above it and date below.
        {
          id: 'dial',
          box: {
            landscape: { x: 50, y: 50, w: 32, aspect: 1 },
            portrait: { x: 50, y: 50, w: 90, aspect: 1 },
          },
          enter: ignite(0.02, 0.3),
          drift: { rotate: 30 },
        },
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 11, w: 60 }, portrait: { x: 50, y: 17, w: 86 } },
          enter: light(0.04, 0.2),
        },
        {
          id: 'timer',
          box: { landscape: { x: 50, y: 50, w: 26 }, portrait: { x: 50, y: 50, w: 70 } },
          enter: lift(0.1, 0.34),
        },
        {
          id: 'date',
          box: { landscape: { x: 50, y: 89, w: 60 }, portrait: { x: 50, y: 83, w: 86 } },
          enter: light(0.24, 0.4),
        },
        ...diamonds(4),
      ],
    },
    {
      id: 'celebration',
      // On phones the date and the venue arrive in turn, each with about a screen of its own.
      length: 3.6,
      rest: 0.62,
      camera: glide(4),
      transition: along,
      layers: [
        { id: 'heading', box: head, enter: light(0.02, 0.14) },
        {
          id: 'when',
          box: { landscape: { x: 30, y: 56, w: 34 }, portrait: { x: 50, y: 55, w: 88 } },
          enter: { landscape: doorStart(0.04, 0.28), portrait: doorStart(0.02, 0.18) },
          exit: { portrait: nextFloor(0.36, 0.44) },
          drift: { landscape: { y: -1.5 }, portrait: {} },
        },
        {
          id: 'where',
          box: { landscape: { x: 70, y: 56, w: 34 }, portrait: { x: 50, y: 55, w: 88 } },
          enter: { landscape: doorEnd(0.12, 0.36), portrait: doorEnd(0.46, 0.6) },
          drift: { landscape: { y: 1.5 }, portrait: {} },
        },
        ...diamonds(5),
      ],
    },
    {
      id: 'schedule',
      length: 0.9,
      perBeat: 1,
      rest: 0.2,
      camera: glide(6),
      transition: upstairs,
      layers: [
        {
          id: 'stem',
          box: {
            landscape: { x: 50, y: 58, w: 1, h: 64 },
            portrait: { x: 10, y: 57, w: 1.5, h: 66 },
          },
          enter: { preset: 'reveal-down', from: 0, to: 0.2, ease: 'out' },
        },
        { id: 'heading', box: head, enter: light(0, 0.08) },
        {
          id: 'items',
          box: { landscape: { x: 50, y: 58, w: 62 }, portrait: { x: 54, y: 57, w: 78 } },
          beats: { from: 0.04, to: 0.98, overlap: 0.15 },
          enter: lift(0, 0.24),
          exit: nextFloor(0.82, 1),
        },
        ...diamonds(6),
      ],
    },
    {
      id: 'gallery',
      length: 1,
      // About a screen per pair of photographs, so no pair is scrolled past.
      perBeat: 1.3,
      rest: 0.2,
      camera: glide(8),
      transition: along,
      layers: [
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 9, w: 60 }, portrait: { x: 50, y: 7, w: 88 } },
          enter: light(0, 0.06),
        },
        {
          id: 'window-a',
          box: {
            landscape: { x: 30, y: 56, w: 24, aspect: 0.74 },
            portrait: { x: 32, y: 36, w: 54, aspect: 0.76, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: shutterUp(0, 0.3),
          exit: nextFloor(0.74, 1),
        },
        {
          id: 'window-b',
          box: {
            landscape: { x: 70, y: 56, w: 24, aspect: 0.74 },
            portrait: { x: 68, y: 72, w: 54, aspect: 0.76, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          // Starts a moment after its pair and ends with it: the pair shares one scroll stop.
          enter: shutterDown(0.06, 0.3),
          exit: nextFloor(0.74, 1),
        },
        // An odd photo at the end, on its own in the middle.
        {
          id: 'window-solo',
          box: {
            landscape: { x: 50, y: 56, w: 24, aspect: 0.74 },
            portrait: { x: 50, y: 52, w: 70, aspect: 0.76, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: shutterUp(0, 0.3),
          exit: nextFloor(0.74, 1),
        },
        ...diamonds(7),
      ],
    },
    {
      id: 'invitation',
      length: 1.7,
      rest: 1,
      camera: { from: { zoom: 1.06, y: -3 }, to: { zoom: 1 }, ease: 'gentle' },
      layers: [
        {
          id: 'aura',
          box: {
            landscape: { x: 50, y: 38, w: 36, aspect: 1 },
            portrait: { x: 50, y: 37, w: 108, aspect: 1 },
          },
          enter: ignite(0.02, 0.36),
          drift: { rotate: 15 },
        },
        {
          id: 'reply',
          box: { landscape: { x: 50, y: 38, w: 27 }, portrait: { x: 50, y: 37, w: 74 } },
          enter: lift(0.06, 0.32),
        },
        // On phones, clear of the music button in the bottom corner, even on a short screen.
        {
          id: 'closing',
          box: { landscape: { x: 50, y: 82, w: 56 }, portrait: { x: 50, y: 76, w: 88 } },
          enter: lift(0.24, 0.5),
        },
        ...diamonds(8),
      ],
    },
  ],
});
