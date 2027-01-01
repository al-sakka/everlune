import { defineScrollWorld } from '@everlune/invitation-core';

/**
 * Dunes — "the long walk". The camera tracks sideways along the ridge while two crests of sand
 * and a caravan pass at different speeds; text is uncovered as if by wind and each scene melts
 * into the next like heat haze.
 *
 * Coordinates are stage percentages; `portrait` boxes and motions recompose every scene for
 * phones. Scene ids, sections, beats and pacing follow the shared invitation narrative.
 */

type Motion = {
  readonly preset: 'fade' | 'rise' | 'slide-start' | 'slide-end' | 'zoom-in';
  readonly from: number;
  readonly to: number;
  readonly ease?: 'gentle' | 'out' | 'in' | 'cinematic' | 'linear' | 'linger';
  readonly amount?: number;
};

const haze = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'gentle' });
/** Text settles from the side the wind blows from… */
const settle = (from: number, to: number): Motion => ({
  preset: 'slide-end',
  from,
  to,
  ease: 'gentle',
  amount: 7,
});
/** …and is carried off the other way. */
const blownAway = (from: number, to: number): Motion => ({
  preset: 'slide-start',
  from,
  to,
  ease: 'in',
  amount: 12,
});
/** Photographs come up over the ridge like the sun, and set behind it. */
const sunrise = (from: number, to: number): Motion => ({
  preset: 'rise',
  from,
  to,
  ease: 'out',
  amount: 26,
});
const sunset = (from: number, to: number): Motion => ({
  preset: 'rise',
  from,
  to,
  ease: 'in',
  amount: 26,
});
const blaze = (from: number, to: number): Motion => ({
  preset: 'zoom-in',
  from,
  to,
  ease: 'out',
  amount: 0.4,
});
const dusk = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'in' });

/** Heat haze: one place melts into the next. */
const mirage = { type: 'dissolve', length: 0.8 } as const;
/** Along the ridge to the next valley. */
const along = { type: 'pan', length: 0.85 } as const;
/** Into the sun. */
const through = (strength: number, y: number) =>
  ({ type: 'zoom', length: 0.8, strength, origin: { x: 50, y } }) as const;

const head = { landscape: { x: 50, y: 13, w: 64 }, portrait: { x: 50, y: 10, w: 88 } } as const;

/** Tracking along the ridge, rising and dipping with it. */
const track = (distance: number, dip = 1) =>
  ({
    from: { x: distance / 2, y: -dip },
    to: { x: -distance / 2, y: dip },
    ease: 'linear',
  }) as const;

/** Grains of sand streaming low across the stage, off the text. Deterministic positions. */
export const GRAINS = 3;
const grains = (seed: number) =>
  Array.from({ length: GRAINS }, (_, index) => {
    const k = (seed * 5 + index * 7) % 13;
    return {
      id: `mote-${String(index + 1)}`,
      box: {
        landscape: { x: 70 + k * 3, y: 91 + (k % 6) * 1.4, w: 1, aspect: 1 },
        portrait: { x: 66 + k * 4, y: 95 + (k % 6) * 0.8, w: 1 + (k % 3) * 0.5, aspect: 1 },
      },
      drift: { x: -50 - (k % 4) * 14, y: -4 - (k % 3) * 2, ease: 'linear' as const },
    };
  });

/** Fronds lean in above, palms stand below: the oasis the invitation starts from. */
const corners = [
  {
    id: 'corner-1',
    box: {
      landscape: { x: 8, y: 13, w: 17, aspect: 1.36 },
      portrait: { x: 15, y: 6, w: 36, aspect: 1.36 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.7, ease: 'in', amount: 26 },
  },
  {
    id: 'corner-2',
    box: {
      landscape: { x: 92, y: 13, w: 17, aspect: 1.36 },
      portrait: { x: 85, y: 6, w: 36, aspect: 1.36 },
    },
    exit: { preset: 'slide-end', from: 0.1, to: 0.7, ease: 'in', amount: 26 },
  },
  {
    id: 'corner-3',
    box: {
      landscape: { x: 6, y: 78, w: 15, aspect: 0.62 },
      portrait: { x: 1, y: 86, w: 33, aspect: 0.62 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.8, ease: 'in', amount: 30 },
  },
  {
    id: 'corner-4',
    box: {
      landscape: { x: 96, y: 82, w: 12, aspect: 0.62 },
      portrait: { x: 100, y: 88, w: 27, aspect: 0.62 },
    },
    exit: { preset: 'slide-end', from: 0.1, to: 0.8, ease: 'in', amount: 30 },
  },
] as const;

/** The ridges, passing at two speeds; the caravan walks the far one. */
const ground = [
  {
    id: 'ground-1',
    box: { landscape: { x: 20, y: 95.5, w: 48, h: 18 }, portrait: { x: 50, y: 96, w: 190, h: 14 } },
    drift: { landscape: { x: 9 }, portrait: { x: 34 } },
  },
  {
    id: 'ground-2',
    box: { landscape: { x: 50, y: 103, w: 60, h: 18 }, portrait: { x: 50, y: 104, w: 210, h: 14 } },
    drift: { landscape: { x: -12 }, portrait: { x: -44 } },
  },
] as const;

const opening = (withPhoto: boolean) =>
  ({
    id: withPhoto ? 'opening-photo' : 'opening',
    length: 1.7,
    rest: 0,
    camera: { from: {}, to: { x: -2, zoom: 1.05 }, ease: 'linear' },
    transition: through(2.2, 70),
    layers: [
      ...ground,

      {
        id: 'glow',
        box: withPhoto
          ? {
              landscape: { x: 70, y: 47, w: 74, aspect: 1 },
              portrait: { x: 50, y: 66, w: 200, aspect: 1 },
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
                landscape: { x: 70, y: 47, w: 27, aspect: 0.78 },
                portrait: { x: 50, y: 67, w: 60, aspect: 0.76, fitHeight: true },
              },
              drift: { zoom: 0.03 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 33, y: 24, w: 46 }, portrait: { x: 50, y: 9, w: 62 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 33, y: 42, w: 46 }, portrait: { x: 50, y: 22, w: 90 } },
            },
            {
              id: 'invite',
              box: { landscape: { x: 33, y: 60, w: 36 }, portrait: { x: 50, y: 34.5, w: 72 } },
            },
            {
              id: 'meta',
              box: { landscape: { x: 33, y: 71, w: 42 }, portrait: { x: 50, y: 43, w: 84 } },
            },
            {
              id: 'tagline',
              box: { landscape: { x: 33, y: 81, w: 36 }, portrait: { x: 50, y: 94, w: 70 } },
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
              drift: { rotate: 14 },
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
      ...grains(1),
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
      box: { landscape: { x: 50, y: 52, w: 50 }, portrait: { x: 50, y: 48, w: 78 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: settle(0.08, 0.3),
      exit: blownAway(0.72, 0.92),
    },
    {
      id: `mark${suffix}`,
      box: {
        landscape: { x: 50, y: 31, w: 9, aspect: 1 },
        portrait: { x: 50, y: 36, w: 42, aspect: 1 },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: sunrise(0, 0.3),
      exit: dusk(0.76, 0.96),
      drift: { y: -0.6 },
    },
    {
      id: `milestone${suffix}`,
      box: { landscape: { x: 50, y: 56, w: 46 }, portrait: { x: 50, y: 60, w: 76 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: settle(0.16, 0.38),
      exit: blownAway(0.72, 0.92),
    },
    // A milestone with a photo: the picture beside (landscape) or above (portrait) its text,
    // in the same beat slot as a plain milestone.
    {
      id: `snap${suffix}`,
      box: {
        landscape: { x: 32, y: 53, w: 24, aspect: 0.8 },
        portrait: { x: 50, y: 37, w: 60, aspect: 0.8, fitHeight: true },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: sunrise(0.04, 0.32),
      exit: sunset(0.72, 0.94),
      drift: { zoom: 0.04 },
    },
    {
      id: `moment${suffix}`,
      box: { landscape: { x: 66, y: 56, w: 36 }, portrait: { x: 50, y: 71, w: 72 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: settle(0.16, 0.38),
      exit: blownAway(0.72, 0.92),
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
        landscape: { x: 30, y: 52, w: 32, aspect: 1.15 },
        portrait: { x: 50, y: 33, w: 78, aspect: 1.15, fitHeight: true },
      },
      enter: sunrise(0.02, paragraphs.from + 0.05),
      ...(leaves ? { exit: sunset(paragraphs.to - 0.06, paragraphs.to - 0.015) } : {}),
      drift: { zoom: 0.04 },
    },
    {
      id: `para-under${suffix}`,
      box: { landscape: { x: 69, y: 54, w: 38 }, portrait: { x: 50, y: 73, w: 72 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: settle(0.08, 0.3),
      exit: blownAway(0.72, 0.92),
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
    camera: track(4),
    transition: mirage,
    layers: [
      ...ground,

      { id: 'heading', box: head, enter: haze(0.02, 0.16) },
      ...(withIntro
        ? ([
            {
              id: 'halo',
              // The introduction sits inside the ornament's clear centre.
              box: {
                landscape: { x: 50, y: 50, w: 36, aspect: 1 },
                portrait: { x: 50, y: 47, w: 98, aspect: 1 },
              },
              enter: blaze(0.02, 0.2),
              exit: { preset: 'rise', from: 0.3, to: 0.4, ease: 'in', amount: 30 },
              drift: { rotate: 14 },
            },
            {
              id: 'intro',
              box: { landscape: { x: 50, y: 50, w: 21 }, portrait: { x: 50, y: 47, w: 56 } },
              enter: settle(0.05, 0.22),
              exit: dusk(0.3, 0.36),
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
          landscape: { x: 28, y: 41, w: 20, aspect: 0.8 },
          portrait: { x: 50, y: 34.5, w: 60, aspect: 0.8, fitHeight: true },
        },
        enter: {
          landscape: sunrise(o(0.36), o(0.52)),
          portrait: sunrise(o(0.33), o(0.41)),
        },
        exit: { portrait: sunset(o(0.55), o(0.61)) },
        drift: { y: -1.5 },
      },
      {
        id: 'about-1',
        box: { landscape: { x: 28, y: 77, w: 30 }, portrait: { x: 50, y: 67, w: 86 } },
        enter: { landscape: settle(o(0.4), o(0.54)), portrait: settle(o(0.35), o(0.43)) },
        exit: { portrait: blownAway(o(0.55), o(0.61)) },
      },
      {
        id: 'photo-2',
        box: {
          landscape: { x: 72, y: 41, w: 20, aspect: 0.8 },
          portrait: { x: 50, y: 34.5, w: 60, aspect: 0.8, fitHeight: true },
        },
        enter: {
          landscape: sunrise(o(0.4), o(0.56)),
          portrait: sunrise(o(0.6), o(0.68)),
        },
        drift: { y: -1.5 },
      },
      {
        id: 'about-2',
        box: { landscape: { x: 72, y: 77, w: 30 }, portrait: { x: 50, y: 67, w: 86 } },
        enter: { landscape: settle(o(0.44), o(0.58)), portrait: settle(o(0.62), o(0.7)) },
      },
      ...grains(2),
    ],
  } as const;
};

export const dunesWorld = defineScrollWorld({
  id: 'dunes',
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
      camera: track(4, 3),
      transition: mirage,
      layers: [
        ...ground,

        // In the margin: the captions never cross it.
        {
          id: 'path',
          box: {
            landscape: { x: 11, y: 50, w: 15, h: 150 },
            portrait: { x: 3, y: 50, w: 24, h: 150 },
          },
        },
        { id: 'heading', box: head, enter: haze(0, 0.06) },
        // Paragraphs are few, moments and milestones many: share the scene so beats pace evenly.
        ...storyLayers({ from: 0.05, to: 0.36 }, { from: 0.34, to: 0.9 }, ''),
        ...storyLayers({ from: 0.05, to: 0.88 }, { from: 0.05, to: 0.88 }, '-solo'),
        ...childhoodLayers({ from: 0.05, to: 0.36 }, '', true),
        ...childhoodLayers({ from: 0.05, to: 0.88 }, '-solo', false),
        ...grains(3),
      ],
    },
    {
      id: 'countdown',
      length: 1.6,
      rest: 0.5,
      camera: { from: { zoom: 1.08, x: 2 }, to: { zoom: 1 }, ease: 'gentle' },
      transition: through(2.8, 50),
      layers: [
        ...ground,

        // The timer sits inside the dial's clear centre; heading above it and date below.
        {
          id: 'dial',
          box: {
            landscape: { x: 50, y: 48, w: 34, aspect: 1 },
            portrait: { x: 50, y: 48, w: 96, aspect: 1 },
          },
          enter: blaze(0.02, 0.3),
          drift: { rotate: 24 },
        },
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 9, w: 60 }, portrait: { x: 50, y: 14, w: 86 } },
          enter: haze(0.04, 0.2),
        },
        {
          id: 'timer',
          box: { landscape: { x: 50, y: 48, w: 27 }, portrait: { x: 50, y: 48, w: 70 } },
          enter: haze(0.1, 0.34),
        },
        {
          id: 'date',
          box: { landscape: { x: 50, y: 85, w: 60 }, portrait: { x: 50, y: 79, w: 86 } },
          enter: haze(0.24, 0.4),
        },
        ...grains(4),
      ],
    },
    {
      id: 'celebration',
      // On phones the date and the venue arrive in turn, each with about a screen of its own.
      length: 3.6,
      rest: 0.62,
      camera: track(3),
      transition: mirage,
      layers: [
        ...ground,

        { id: 'heading', box: head, enter: haze(0.02, 0.14) },
        {
          id: 'when',
          box: { landscape: { x: 30, y: 54, w: 34 }, portrait: { x: 50, y: 52, w: 88 } },
          enter: { landscape: sunrise(0.04, 0.28), portrait: sunrise(0.02, 0.18) },
          exit: { portrait: sunset(0.36, 0.44) },
          drift: { landscape: { y: -1.5 }, portrait: {} },
        },
        {
          id: 'where',
          box: { landscape: { x: 70, y: 54, w: 34 }, portrait: { x: 50, y: 52, w: 88 } },
          enter: { landscape: sunrise(0.12, 0.36), portrait: sunrise(0.46, 0.6) },
          drift: { landscape: { y: 1.5 }, portrait: {} },
        },
        ...grains(5),
      ],
    },
    {
      id: 'schedule',
      length: 0.9,
      perBeat: 1,
      rest: 0.2,
      camera: track(3),
      transition: mirage,
      layers: [
        ...ground,

        {
          id: 'stem',
          box: { landscape: { x: 50, y: 54, w: 1, h: 60 }, portrait: { x: 9, y: 52, w: 2, h: 60 } },
          enter: { preset: 'reveal-down', from: 0, to: 0.2, ease: 'out' },
        },
        { id: 'heading', box: head, enter: haze(0, 0.08) },
        {
          id: 'items',
          box: { landscape: { x: 50, y: 54, w: 62 }, portrait: { x: 54, y: 52, w: 78 } },
          beats: { from: 0.04, to: 0.98, overlap: 0.15 },
          enter: settle(0, 0.24),
          exit: blownAway(0.82, 1),
        },
        ...grains(6),
      ],
    },
    {
      id: 'gallery',
      length: 1,
      // About a screen per pair of photographs, so no pair is scrolled past.
      perBeat: 1.3,
      rest: 0.2,
      camera: track(3, 2),
      transition: along,
      layers: [
        ...ground,

        {
          id: 'heading',
          box: { landscape: { x: 50, y: 9, w: 60 }, portrait: { x: 50, y: 7, w: 88 } },
          enter: haze(0, 0.06),
        },
        {
          id: 'window-a',
          box: {
            landscape: { x: 31, y: 53, w: 26, aspect: 0.8 },
            portrait: { x: 34, y: 34, w: 56, aspect: 0.8, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: sunrise(0, 0.3),
          exit: sunset(0.74, 1),
          drift: { y: -3, x: -1 },
        },
        {
          id: 'window-b',
          box: {
            landscape: { x: 69, y: 55, w: 24, aspect: 0.8 },
            portrait: { x: 65, y: 69, w: 56, aspect: 0.8, fitHeight: true },
          },
          beats: { from: 0.14, to: 0.8, overlap: 0.2 },
          enter: sunrise(0, 0.3),
          exit: sunset(0.74, 1),
          drift: { y: -2, x: 1 },
        },
        // An odd photo at the end, on its own in the middle.
        {
          id: 'window-solo',
          box: {
            landscape: { x: 50, y: 53, w: 26, aspect: 0.8 },
            portrait: { x: 50, y: 52, w: 70, aspect: 0.8, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: sunrise(0, 0.3),
          exit: sunset(0.74, 1),
        },
        ...grains(7),
      ],
    },
    {
      id: 'invitation',
      length: 1.7,
      rest: 1,
      camera: { from: { x: 3, zoom: 1.04 }, to: {}, ease: 'gentle' },
      layers: [
        ...ground,

        {
          id: 'aura',
          box: {
            landscape: { x: 50, y: 38, w: 36, aspect: 1 },
            portrait: { x: 50, y: 37, w: 114, aspect: 1 },
          },
          enter: blaze(0.02, 0.36),
          drift: { rotate: 15 },
        },
        {
          id: 'reply',
          box: { landscape: { x: 50, y: 38, w: 27 }, portrait: { x: 50, y: 37, w: 74 } },
          enter: settle(0.06, 0.32),
        },
        // On phones, clear of the music button in the bottom corner, even on a short screen.
        {
          id: 'closing',
          box: { landscape: { x: 50, y: 82, w: 56 }, portrait: { x: 50, y: 73, w: 88 } },
          enter: settle(0.24, 0.5),
        },
        ...grains(8),
      ],
    },
  ],
});
