import { defineScrollWorld } from '@everlune/invitation-core';

/**
 * Voyage — "window seat". Everything travels sideways: scenes pan by like countries, stamps are
 * slapped down slightly askew, cards slide out of a ticket wallet and the skyline slips past at
 * two speeds.
 *
 * Coordinates are stage percentages; `portrait` boxes and motions recompose every scene for
 * phones. Scene ids, sections, beats and pacing follow the shared invitation narrative.
 */

type Motion = {
  readonly preset: 'fade' | 'rise' | 'slide-start' | 'slide-end' | 'zoom-in' | 'zoom-out';
  readonly from: number;
  readonly to: number;
  readonly ease?: 'gentle' | 'out' | 'in' | 'cinematic' | 'linear' | 'linger';
  readonly amount?: number;
};

const fade = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'gentle' });
const type = (from: number, to: number): Motion => ({
  preset: 'rise',
  from,
  to,
  ease: 'out',
  amount: 4,
});
/** Out by the way we came: everything leaves towards the start edge, like scenery. */
const depart = (from: number, to: number): Motion => ({
  preset: 'slide-start',
  from,
  to,
  ease: 'in',
  amount: 30,
});
/** A stamp pressed down onto the page. */
const press = (from: number, to: number): Motion => ({
  preset: 'zoom-out',
  from,
  to,
  ease: 'cinematic',
  amount: 0.4,
});
const arrive = (from: number, to: number): Motion => ({
  preset: 'slide-end',
  from,
  to,
  ease: 'out',
  amount: 30,
});
const arriveBack = (from: number, to: number): Motion => ({
  preset: 'slide-start',
  from,
  to,
  ease: 'out',
  amount: 30,
});
const globe = (from: number, to: number): Motion => ({
  preset: 'zoom-in',
  from,
  to,
  ease: 'out',
  amount: 0.35,
});
const gone = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'in' });

/** The next country slides into the window. */
const onward = { type: 'pan', length: 0.85 } as const;
/** In through the middle of the compass. */
const through = (strength: number, y: number) =>
  ({ type: 'zoom', length: 0.8, strength, origin: { x: 50, y } }) as const;
const clouds = { type: 'dissolve', length: 0.8 } as const;

const head = { landscape: { x: 50, y: 13, w: 64 }, portrait: { x: 50, y: 10, w: 88 } } as const;

/** A level cruise from side to side. */
const cruise = (distance: number, climb = 0) =>
  ({
    from: { x: -distance / 2, y: climb / 2 },
    to: { x: distance / 2, y: -climb / 2 },
    ease: 'linear',
  }) as const;

/** Paper planes gliding along the side margins, clear of the text. Deterministic positions. */
export const PLANES = 3;
const planes = (seed: number) =>
  Array.from({ length: PLANES }, (_, index) => {
    const k = (seed * 5 + index * 7) % 11;
    // One plane by the start edge, two by the end edge, never level with one another.
    const x = index === 1 ? 5 + (k % 3) : 88 + (k % 4) * 2;
    const y = [88, 94, 5][index] ?? 88;
    return {
      id: `mote-${String(index + 1)}`,
      box: {
        landscape: { x, y: y + (k % 4), w: 1.6 + (k % 3) * 0.5, aspect: 1.25 },
        portrait: { x, y: y + (k % 4), w: 4 + (k % 3) * 1.4, aspect: 1.25 },
      },
      drift: { x: index === 1 ? 3 : 8, y: -8, ease: 'linear' as const },
    };
  });

/** Paper planes taking off above, clouds drifting by below. */
const corners = [
  {
    id: 'corner-1',
    box: {
      landscape: { x: 57, y: 13, w: 13, aspect: 1.46 },
      portrait: { x: 17, y: 6.5, w: 32, aspect: 1.46 },
    },
    exit: { preset: 'slide-end', from: 0.1, to: 0.8, ease: 'in', amount: 60 },
  },
  {
    id: 'corner-2',
    box: {
      landscape: { x: 93, y: 28, w: 12, aspect: 1.87 },
      portrait: { x: 95, y: 5, w: 30, aspect: 1.87 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.8, ease: 'in', amount: 30 },
  },
  {
    id: 'corner-3',
    box: {
      landscape: { x: 5, y: 18, w: 16, aspect: 1.87 },
      portrait: { x: 5, y: 41, w: 28, aspect: 1.87 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.8, ease: 'in', amount: 30 },
  },
  {
    id: 'corner-4',
    box: {
      landscape: { x: 84, y: 86, w: 18, aspect: 1.87 },
      portrait: { x: 92, y: 60, w: 36, aspect: 1.87 },
    },
    exit: { preset: 'slide-start', from: 0.08, to: 0.8, ease: 'in', amount: 40 },
  },
] as const;

/** The skyline, slipping past at two speeds. */
const ground = [
  {
    id: 'ground-1',
    box: { landscape: { x: 50, y: 92, w: 40, h: 17 }, portrait: { x: 50, y: 97, w: 200, h: 14 } },
    drift: { landscape: { x: -6 }, portrait: { x: -26 } },
  },
  {
    id: 'ground-2',
    box: {
      landscape: { x: 50, y: 99, w: 44, h: 17 },
      portrait: { x: 50, y: 101.5, w: 220, h: 14 },
    },
    drift: { landscape: { x: -14 }, portrait: { x: -52 } },
  },
] as const;

const opening = (withPhoto: boolean) =>
  ({
    id: withPhoto ? 'opening-photo' : 'opening',
    length: 1.7,
    rest: 0,
    camera: { from: { zoom: 1 }, to: { zoom: 1.05, x: 2 }, ease: 'linear' },
    transition: onward,
    layers: [
      ...ground,

      {
        id: 'glow',
        box: withPhoto
          ? {
              landscape: { x: 29, y: 48, w: 60, aspect: 1 },
              portrait: { x: 53, y: 25, w: 150, aspect: 1 },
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
                landscape: { x: 29, y: 48, w: 30, aspect: 0.86 },
                portrait: { x: 53, y: 25, w: 64, aspect: 0.88, fitHeight: true },
              },
              drift: { y: -1 },
            },
            {
              id: 'stamp',
              box: {
                landscape: { x: 44, y: 73, w: 15, aspect: 1.5 },
                portrait: { x: 80, y: 40.5, w: 40, aspect: 1.5 },
              },
              drift: { rotate: 3 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 74, y: 24, w: 42 }, portrait: { x: 50, y: 49, w: 82 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 74, y: 43, w: 42 }, portrait: { x: 50, y: 62, w: 82 } },
            },
            {
              id: 'invite',
              box: { landscape: { x: 74, y: 62, w: 42 }, portrait: { x: 50, y: 75.5, w: 82 } },
            },
            {
              id: 'meta',
              box: { landscape: { x: 74, y: 73, w: 42 }, portrait: { x: 50, y: 84.5, w: 82 } },
            },
            {
              id: 'tagline',
              box: { landscape: { x: 74, y: 82, w: 42 }, portrait: { x: 50, y: 94, w: 70 } },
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
              drift: { rotate: 30 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 50, y: 12, w: 60 }, portrait: { x: 50, y: 17, w: 86 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 50, y: 43.5, w: 28 }, portrait: { x: 50, y: 43, w: 70 } },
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
      ...planes(1),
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
      box: { landscape: { x: 50, y: 54, w: 50 }, portrait: { x: 50, y: 49, w: 80 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: type(0.08, 0.3),
      exit: depart(0.72, 0.92),
    },
    {
      id: `mark${suffix}`,
      box: {
        landscape: { x: 50, y: 31, w: 9, aspect: 1 },
        portrait: { x: 50, y: 34, w: 27, aspect: 1 },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: press(0, 0.3),
      exit: gone(0.76, 0.96),
      drift: { rotate: 14 },
    },
    {
      id: `milestone${suffix}`,
      box: { landscape: { x: 50, y: 59, w: 46 }, portrait: { x: 50, y: 55, w: 76 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: type(0.16, 0.38),
      exit: depart(0.72, 0.92),
    },
    // A milestone with a photo: the picture beside (landscape) or above (portrait) its text,
    // in the same beat slot as a plain milestone.
    {
      id: `snap${suffix}`,
      box: {
        landscape: { x: 32, y: 55, w: 25, aspect: 0.86 },
        portrait: { x: 50, y: 38, w: 62, aspect: 0.86, fitHeight: true },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: press(0.04, 0.32),
      exit: depart(0.72, 0.94),
      drift: { rotate: 2 },
    },
    {
      id: `moment${suffix}`,
      box: { landscape: { x: 66, y: 56, w: 36 }, portrait: { x: 50, y: 71, w: 72 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: type(0.16, 0.38),
      exit: depart(0.72, 0.92),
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
        landscape: { x: 30, y: 54, w: 32, aspect: 1.15 },
        portrait: { x: 50, y: 34, w: 80, aspect: 1.15, fitHeight: true },
      },
      enter: press(0.02, paragraphs.from + 0.05),
      ...(leaves ? { exit: depart(paragraphs.to - 0.06, paragraphs.to - 0.015) } : {}),
      drift: { rotate: -2 },
    },
    {
      id: `para-under${suffix}`,
      box: { landscape: { x: 69, y: 54, w: 38 }, portrait: { x: 50, y: 73, w: 72 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: type(0.08, 0.3),
      exit: depart(0.72, 0.92),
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
    camera: cruise(3),
    transition: onward,
    layers: [
      ...ground,

      { id: 'heading', box: head, enter: fade(0.02, 0.16) },
      ...(withIntro
        ? ([
            {
              id: 'halo',
              // The introduction sits inside the ornament's clear centre.
              box: {
                landscape: { x: 50, y: 52, w: 34, aspect: 1 },
                portrait: { x: 50, y: 49, w: 92, aspect: 1 },
              },
              enter: globe(0.02, 0.2),
              exit: { preset: 'slide-start', from: 0.3, to: 0.4, ease: 'in', amount: 40 },
              drift: { rotate: 50 },
            },
            {
              id: 'intro',
              box: { landscape: { x: 50, y: 52, w: 21 }, portrait: { x: 50, y: 49, w: 56 } },
              enter: type(0.05, 0.22),
              exit: gone(0.3, 0.36),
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
          landscape: { x: 28, y: 41, w: 21, aspect: 0.88 },
          portrait: { x: 50, y: 35.5, w: 62, aspect: 0.88, fitHeight: true },
        },
        enter: {
          landscape: press(o(0.36), o(0.52)),
          portrait: press(o(0.33), o(0.41)),
        },
        exit: { portrait: depart(o(0.55), o(0.61)) },
        drift: { rotate: -3 },
      },
      {
        id: 'about-1',
        box: { landscape: { x: 28, y: 78, w: 32 }, portrait: { x: 50, y: 68, w: 86 } },
        enter: { landscape: type(o(0.4), o(0.54)), portrait: type(o(0.35), o(0.43)) },
        exit: { portrait: depart(o(0.55), o(0.61)) },
      },
      {
        id: 'photo-2',
        box: {
          landscape: { x: 72, y: 41, w: 21, aspect: 0.88 },
          portrait: { x: 50, y: 35.5, w: 62, aspect: 0.88, fitHeight: true },
        },
        enter: {
          landscape: press(o(0.4), o(0.56)),
          portrait: press(o(0.6), o(0.68)),
        },
        drift: { rotate: 3 },
      },
      {
        id: 'about-2',
        box: { landscape: { x: 72, y: 78, w: 32 }, portrait: { x: 50, y: 68, w: 86 } },
        enter: { landscape: type(o(0.44), o(0.58)), portrait: type(o(0.62), o(0.7)) },
      },
      ...planes(2),
    ],
  } as const;
};

export const voyageWorld = defineScrollWorld({
  id: 'voyage',
  version: '1.0.0',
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
      camera: cruise(3, 5),
      transition: clouds,
      layers: [
        ...ground,

        // In the margin: the captions never cross it.
        {
          id: 'path',
          box: {
            landscape: { x: 12, y: 50, w: 18, h: 150 },
            portrait: { x: 2, y: 50, w: 30, h: 150 },
          },
        },
        { id: 'heading', box: head, enter: fade(0, 0.06) },
        // Paragraphs are few, moments and milestones many: share the scene so beats pace evenly.
        ...storyLayers({ from: 0.05, to: 0.36 }, { from: 0.34, to: 0.9 }, ''),
        ...storyLayers({ from: 0.05, to: 0.88 }, { from: 0.05, to: 0.88 }, '-solo'),
        ...childhoodLayers({ from: 0.05, to: 0.36 }, '', true),
        ...childhoodLayers({ from: 0.05, to: 0.88 }, '-solo', false),
        ...planes(3),
      ],
    },
    {
      id: 'countdown',
      length: 1.6,
      rest: 0.5,
      camera: { from: { zoom: 1.08, x: -2 }, to: { zoom: 1 }, ease: 'gentle' },
      transition: through(2.6, 50),
      layers: [
        ...ground,

        // The timer sits inside the dial's clear centre; heading above it and date below.
        {
          id: 'dial',
          box: {
            landscape: { x: 50, y: 50, w: 34, aspect: 1 },
            portrait: { x: 50, y: 49, w: 96, aspect: 1 },
          },
          enter: globe(0.02, 0.3),
          drift: { rotate: 24 },
        },
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 10, w: 60 }, portrait: { x: 50, y: 14, w: 86 } },
          enter: fade(0.04, 0.2),
        },
        {
          id: 'timer',
          box: { landscape: { x: 50, y: 50, w: 26 }, portrait: { x: 50, y: 49, w: 70 } },
          enter: type(0.1, 0.34),
        },
        {
          id: 'date',
          box: { landscape: { x: 50, y: 89, w: 60 }, portrait: { x: 50, y: 82, w: 86 } },
          enter: fade(0.24, 0.4),
        },
        ...planes(4),
      ],
    },
    {
      id: 'celebration',
      // On phones the date and the venue arrive in turn, each with about a screen of its own.
      length: 3.6,
      rest: 0.62,
      camera: cruise(3),
      transition: onward,
      layers: [
        ...ground,

        { id: 'heading', box: head, enter: fade(0.02, 0.14) },
        {
          id: 'when',
          box: { landscape: { x: 30, y: 56, w: 34 }, portrait: { x: 50, y: 55, w: 88 } },
          enter: { landscape: arriveBack(0.04, 0.28), portrait: arriveBack(0.02, 0.18) },
          exit: { portrait: depart(0.36, 0.44) },
          drift: { landscape: { y: -1.5 }, portrait: {} },
        },
        {
          id: 'where',
          box: { landscape: { x: 70, y: 56, w: 34 }, portrait: { x: 50, y: 55, w: 88 } },
          enter: { landscape: arrive(0.12, 0.36), portrait: arrive(0.46, 0.6) },
          drift: { landscape: { y: 1.5 }, portrait: {} },
        },
        ...planes(5),
      ],
    },
    {
      id: 'schedule',
      length: 0.9,
      perBeat: 1,
      rest: 0.2,
      camera: cruise(2, 2),
      transition: onward,
      layers: [
        ...ground,

        {
          id: 'stem',
          box: { landscape: { x: 50, y: 56, w: 1, h: 1 }, portrait: { x: 50, y: 54, w: 1, h: 1 } },
          enter: { preset: 'reveal-down', from: 0, to: 0.2, ease: 'out' },
        },
        { id: 'heading', box: head, enter: fade(0, 0.08) },
        {
          id: 'items',
          box: { landscape: { x: 50, y: 56, w: 50 }, portrait: { x: 50, y: 54, w: 88 } },
          beats: { from: 0.04, to: 0.98, overlap: 0.15 },
          enter: arrive(0, 0.24),
          exit: depart(0.82, 1),
        },
        ...planes(6),
      ],
    },
    {
      id: 'gallery',
      length: 1,
      // About a screen per pair of photographs, so no pair is scrolled past.
      perBeat: 1.3,
      rest: 0.2,
      camera: cruise(3, 3),
      transition: clouds,
      layers: [
        ...ground,

        {
          id: 'heading',
          box: { landscape: { x: 50, y: 9, w: 60 }, portrait: { x: 50, y: 7, w: 88 } },
          enter: fade(0, 0.06),
        },
        {
          id: 'window-a',
          box: {
            landscape: { x: 31, y: 54, w: 27, aspect: 0.84 },
            portrait: { x: 34, y: 34, w: 56, aspect: 0.84, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: press(0, 0.3),
          exit: depart(0.74, 1),
          drift: { x: -2, y: -1 },
        },
        {
          id: 'window-b',
          box: {
            landscape: { x: 69, y: 55, w: 25, aspect: 0.84 },
            portrait: { x: 65, y: 70, w: 56, aspect: 0.84, fitHeight: true },
          },
          beats: { from: 0.14, to: 0.8, overlap: 0.2 },
          enter: press(0, 0.3),
          exit: depart(0.74, 1),
          drift: { x: 2, y: -1 },
        },
        // An odd photo at the end, on its own in the middle.
        {
          id: 'window-solo',
          box: {
            landscape: { x: 50, y: 54, w: 27, aspect: 0.84 },
            portrait: { x: 50, y: 52, w: 70, aspect: 0.84, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: press(0, 0.3),
          exit: depart(0.74, 1),
        },
        ...planes(7),
      ],
    },
    {
      id: 'invitation',
      length: 1.7,
      rest: 1,
      camera: { from: { x: -3, zoom: 1.04 }, to: {}, ease: 'gentle' },
      layers: [
        ...ground,

        {
          id: 'aura',
          box: {
            landscape: { x: 50, y: 38, w: 36, aspect: 1 },
            portrait: { x: 50, y: 37, w: 108, aspect: 1 },
          },
          enter: globe(0.02, 0.36),
          drift: { rotate: 15 },
        },
        {
          id: 'reply',
          box: { landscape: { x: 50, y: 38, w: 27 }, portrait: { x: 50, y: 37, w: 74 } },
          enter: type(0.06, 0.32),
        },
        // On phones, clear of the music button in the bottom corner, even on a short screen.
        {
          id: 'closing',
          box: { landscape: { x: 50, y: 82, w: 56 }, portrait: { x: 50, y: 74, w: 88 } },
          enter: type(0.24, 0.5),
        },
        ...planes(8),
      ],
    },
  ],
});
