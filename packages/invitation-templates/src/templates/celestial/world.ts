import { defineScrollWorld } from '@everlune/invitation-core';

/**
 * Celestial — "charted sky". The camera turns slowly around the pole star: ornaments orbit,
 * photographs open like the moon out of eclipse, and scenes hand over by flying through the
 * astrolabe or dissolving into the next stretch of sky.
 *
 * Coordinates are stage percentages; `portrait` boxes and motions recompose every scene for
 * phones. Scene ids, sections, beats and pacing follow the shared invitation narrative.
 */

type Motion = {
  readonly preset: 'fade' | 'zoom-in' | 'zoom-out' | 'iris' | 'rise' | 'drop';
  readonly from: number;
  readonly to: number;
  readonly ease?: 'gentle' | 'out' | 'in' | 'cinematic' | 'linear' | 'linger';
  readonly amount?: number;
};

const appear = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'gentle' });
/** Text settles forward out of the distance. */
const approach = (from: number, to: number): Motion => ({
  preset: 'zoom-in',
  from,
  to,
  ease: 'out',
  amount: 0.1,
});
/** …and passes the camera on its way out. */
const pass = (from: number, to: number): Motion => ({
  preset: 'zoom-out',
  from,
  to,
  ease: 'in',
  amount: 0.12,
});
/** Photographs open like a moon leaving its eclipse. */
const eclipse = (from: number, to: number): Motion => ({
  preset: 'iris',
  from,
  to,
  ease: 'cinematic',
});
const orbitIn = (from: number, to: number): Motion => ({
  preset: 'zoom-out',
  from,
  to,
  ease: 'out',
  amount: 0.5,
});
const moonrise = (from: number, to: number): Motion => ({
  preset: 'rise',
  from,
  to,
  ease: 'out',
  amount: 9,
});
const setBelow = (from: number, to: number): Motion => ({
  preset: 'zoom-out',
  from,
  to,
  ease: 'in',
  amount: 0.18,
});
const vanish = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'in' });

/** Flying through the scene's focal point, `y` percent down. */
const flyThrough = (strength: number, y: number) =>
  ({ type: 'zoom', length: 0.8, strength, origin: { x: 50, y } }) as const;
/** One stretch of sky dissolving into the next. */
const driftOn = { type: 'dissolve', length: 0.8 } as const;

const head = { landscape: { x: 50, y: 13, w: 64 }, portrait: { x: 50, y: 10, w: 88 } } as const;

/** The sky wheeling slowly around the centre of the stage. */
const wheel = (degrees: number, zoom = 0) =>
  ({
    from: { rotate: -degrees, zoom: 1 + zoom },
    to: { rotate: degrees, zoom: 1 },
    ease: 'linear',
  }) as const;

/** Twinkling stars on the front plane, kept to the side margins. Deterministic positions. */
export const STARS = 5;
const stars = (seed: number) =>
  Array.from({ length: STARS }, (_, index) => {
    const k = (seed * 5 + index * 11) % 17;
    const x = (index + seed) % 2 === 0 ? 2 + (k % 4) : 98 - (k % 4);
    const y = 12 + ((k * 13 + index * 9) % 74);
    return {
      id: `mote-${String(index + 1)}`,
      box: {
        landscape: { x, y, w: 1.2 + (k % 3) * 0.5, aspect: 1 },
        portrait: { x, y, w: 2.6 + (k % 3), aspect: 1 },
      },
      drift: { y: -4 - (k % 3) * 2, rotate: 20, ease: 'linear' as const },
    };
  });

/** Constellations that frame the opening and wheel outward as the guest scrolls in. */
const corners = [
  {
    id: 'corner-1',
    box: {
      landscape: { x: 11, y: 13, w: 24, aspect: 1.78 },
      portrait: { x: 17, y: 8, w: 48, aspect: 1.78 },
    },
    exit: { preset: 'slide-start', from: 0.08, to: 0.75, ease: 'in', amount: 26 },
    drift: { rotate: -8 },
  },
  {
    id: 'corner-2',
    box: {
      landscape: { x: 88, y: 12, w: 22, aspect: 1.78 },
      portrait: { x: 84, y: 7, w: 42, aspect: 1.78 },
    },
    exit: { preset: 'slide-end', from: 0.06, to: 0.7, ease: 'in', amount: 26 },
    drift: { rotate: 8 },
  },
  {
    id: 'corner-3',
    box: {
      landscape: { x: 9, y: 88, w: 22, aspect: 1.78 },
      portrait: { x: 10, y: 93, w: 40, aspect: 1.78 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.8, ease: 'in', amount: 26 },
    drift: { rotate: 7 },
  },
  {
    id: 'corner-4',
    box: {
      landscape: { x: 91, y: 87, w: 24, aspect: 1.78 },
      portrait: { x: 91, y: 93, w: 40, aspect: 1.78 },
    },
    exit: { preset: 'slide-end', from: 0.12, to: 0.8, ease: 'in', amount: 26 },
    drift: { rotate: -7 },
  },
] as const;

const opening = (withPhoto: boolean) =>
  ({
    id: withPhoto ? 'opening-photo' : 'opening',
    length: 1.7,
    rest: 0,
    camera: { from: { zoom: 1 }, to: { zoom: 1.12 }, ease: 'linear' },
    transition: flyThrough(2.4, 46),
    layers: [
      {
        id: 'glow',
        box: withPhoto
          ? {
              landscape: { x: 31, y: 50, w: 58, aspect: 1 },
              portrait: { x: 50, y: 27, w: 140, aspect: 1 },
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
                landscape: { x: 31, y: 50, w: 31, aspect: 1 },
                portrait: { x: 50, y: 27, w: 66, aspect: 1, fitHeight: true },
              },
              drift: { zoom: 0.05, y: -1 },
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
              id: 'crest',
              box: {
                landscape: { x: 50, y: 43.5, w: 30, aspect: 1 },
                portrait: { x: 50, y: 43, w: 94, aspect: 1, fitHeight: true },
              },
              drift: { rotate: 8, zoom: 0.04 },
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
      ...stars(1),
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
      box: { landscape: { x: 50, y: 55, w: 50 }, portrait: { x: 50, y: 50, w: 78 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: approach(0.08, 0.3),
      exit: pass(0.72, 0.92),
    },
    {
      id: `mark${suffix}`,
      box: {
        landscape: { x: 50, y: 34, w: 7, aspect: 1 },
        portrait: { x: 50, y: 35, w: 20, aspect: 1 },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: eclipse(0, 0.3),
      exit: vanish(0.76, 0.96),
      drift: { rotate: 45 },
    },
    {
      id: `milestone${suffix}`,
      box: { landscape: { x: 50, y: 58, w: 46 }, portrait: { x: 50, y: 54, w: 78 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: approach(0.16, 0.38),
      exit: pass(0.72, 0.92),
    },
    // A milestone with a photo: the picture beside (landscape) or above (portrait) its text,
    // in the same beat slot as a plain milestone.
    {
      id: `snap${suffix}`,
      box: {
        landscape: { x: 32, y: 57, w: 20, aspect: 0.7 },
        portrait: { x: 50, y: 39, w: 48, aspect: 0.72, fitHeight: true },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: eclipse(0.04, 0.32),
      exit: setBelow(0.72, 0.94),
      drift: { zoom: 0.04 },
    },
    {
      id: `moment${suffix}`,
      box: { landscape: { x: 66, y: 56, w: 36 }, portrait: { x: 50, y: 71, w: 72 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: approach(0.16, 0.38),
      exit: pass(0.72, 0.92),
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
        landscape: { x: 30, y: 55, w: 32, aspect: 1.35 },
        portrait: { x: 50, y: 34, w: 80, aspect: 1.35, fitHeight: true },
      },
      enter: eclipse(0.02, paragraphs.from + 0.05),
      ...(leaves ? { exit: setBelow(paragraphs.to - 0.06, paragraphs.to - 0.015) } : {}),
      drift: { zoom: 0.04 },
    },
    {
      id: `para-under${suffix}`,
      box: { landscape: { x: 69, y: 54, w: 38 }, portrait: { x: 50, y: 73, w: 72 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: approach(0.08, 0.3),
      exit: pass(0.72, 0.92),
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
    camera: wheel(0.6, 0.03),
    transition: driftOn,
    layers: [
      { id: 'heading', box: head, enter: appear(0.02, 0.16) },
      ...(withIntro
        ? ([
            {
              id: 'halo',
              // The introduction sits inside the ornament's clear centre.
              box: {
                landscape: { x: 50, y: 52, w: 34, aspect: 1 },
                portrait: { x: 50, y: 50, w: 88, aspect: 1 },
              },
              enter: orbitIn(0.02, 0.2),
              exit: { preset: 'zoom-out', from: 0.3, to: 0.4, ease: 'in', amount: 0.8 },
              drift: { rotate: 18 },
            },
            {
              id: 'intro',
              box: { landscape: { x: 50, y: 52, w: 19 }, portrait: { x: 50, y: 50, w: 50 } },
              enter: approach(0.05, 0.22),
              exit: vanish(0.3, 0.36),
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
          landscape: { x: 29, y: 41, w: 21, aspect: 1 },
          portrait: { x: 50, y: 36, w: 66, aspect: 1, fitHeight: true },
        },
        enter: {
          landscape: eclipse(o(0.36), o(0.52)),
          portrait: eclipse(o(0.33), o(0.41)),
        },
        exit: { portrait: setBelow(o(0.55), o(0.61)) },
        drift: { zoom: 0.04 },
      },
      {
        id: 'about-1',
        box: { landscape: { x: 29, y: 78, w: 30 }, portrait: { x: 50, y: 66, w: 88 } },
        enter: { landscape: approach(o(0.4), o(0.54)), portrait: approach(o(0.35), o(0.43)) },
        exit: { portrait: pass(o(0.55), o(0.61)) },
      },
      {
        id: 'photo-2',
        box: {
          landscape: { x: 71, y: 41, w: 21, aspect: 1 },
          portrait: { x: 50, y: 36, w: 66, aspect: 1, fitHeight: true },
        },
        enter: {
          landscape: eclipse(o(0.4), o(0.56)),
          portrait: eclipse(o(0.6), o(0.68)),
        },
        drift: { zoom: 0.04 },
      },
      {
        id: 'about-2',
        box: { landscape: { x: 71, y: 78, w: 30 }, portrait: { x: 50, y: 66, w: 88 } },
        enter: { landscape: approach(o(0.44), o(0.58)), portrait: approach(o(0.62), o(0.7)) },
      },
      ...stars(2),
    ],
  } as const;
};

export const celestialWorld = defineScrollWorld({
  id: 'celestial',
  version: '1.0.0',
  settings: { depth: { back: 0.3, mid: 1, front: 2.2 } },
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
      camera: { from: { y: -6 }, to: { y: 6 }, ease: 'linear' },
      transition: flyThrough(1.8, 50),
      layers: [
        // In the margin: the captions never cross it.
        {
          id: 'path',
          box: {
            landscape: { x: 15, y: 50, w: 22, h: 150 },
            portrait: { x: 0, y: 50, w: 40, h: 150 },
          },
        },
        { id: 'heading', box: head, enter: appear(0, 0.06) },
        // Paragraphs are few, moments and milestones many: share the scene so beats pace evenly.
        ...storyLayers({ from: 0.05, to: 0.36 }, { from: 0.34, to: 0.9 }, ''),
        ...storyLayers({ from: 0.05, to: 0.88 }, { from: 0.05, to: 0.88 }, '-solo'),
        ...childhoodLayers({ from: 0.05, to: 0.36 }, '', true),
        ...childhoodLayers({ from: 0.05, to: 0.88 }, '-solo', false),
        ...stars(3),
      ],
    },
    {
      id: 'countdown',
      length: 1.6,
      rest: 0.5,
      camera: { from: { zoom: 1.14, rotate: -1 }, to: { zoom: 1 }, ease: 'gentle' },
      transition: flyThrough(3, 50),
      layers: [
        // The timer sits inside the dial's clear centre; heading above it and date below.
        {
          id: 'dial',
          box: {
            landscape: { x: 50, y: 50, w: 32, aspect: 1 },
            portrait: { x: 50, y: 50, w: 88, aspect: 1 },
          },
          enter: orbitIn(0.02, 0.3),
          drift: { rotate: 36 },
        },
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 11, w: 60 }, portrait: { x: 50, y: 17, w: 86 } },
          enter: appear(0.04, 0.2),
        },
        {
          id: 'timer',
          box: { landscape: { x: 50, y: 50, w: 26 }, portrait: { x: 50, y: 50, w: 70 } },
          enter: approach(0.1, 0.34),
        },
        {
          id: 'date',
          box: { landscape: { x: 50, y: 89, w: 60 }, portrait: { x: 50, y: 83, w: 86 } },
          enter: appear(0.24, 0.4),
        },
        ...stars(4),
      ],
    },
    {
      id: 'celebration',
      // On phones the date and the venue arrive in turn, each with about a screen of its own.
      length: 3.6,
      rest: 0.62,
      camera: wheel(0.5),
      transition: driftOn,
      layers: [
        { id: 'heading', box: head, enter: appear(0.02, 0.14) },
        {
          id: 'when',
          box: { landscape: { x: 30, y: 56, w: 34 }, portrait: { x: 50, y: 55, w: 88 } },
          enter: { landscape: moonrise(0.04, 0.28), portrait: moonrise(0.02, 0.18) },
          exit: { portrait: setBelow(0.36, 0.44) },
          drift: { landscape: { y: -1.5 }, portrait: {} },
        },
        {
          id: 'where',
          box: { landscape: { x: 70, y: 56, w: 34 }, portrait: { x: 50, y: 55, w: 88 } },
          enter: { landscape: moonrise(0.12, 0.36), portrait: moonrise(0.46, 0.6) },
          drift: { landscape: { y: 1.5 }, portrait: {} },
        },
        ...stars(5),
      ],
    },
    {
      id: 'schedule',
      length: 0.9,
      perBeat: 1,
      rest: 0.2,
      camera: { from: { y: -3 }, to: { y: 3 }, ease: 'linear' },
      transition: driftOn,
      layers: [
        {
          id: 'stem',
          box: { landscape: { x: 50, y: 58, w: 1, h: 64 }, portrait: { x: 9, y: 57, w: 2, h: 66 } },
          enter: { preset: 'reveal-down', from: 0, to: 0.2, ease: 'out' },
        },
        { id: 'heading', box: head, enter: appear(0, 0.08) },
        {
          id: 'items',
          box: { landscape: { x: 50, y: 58, w: 62 }, portrait: { x: 54, y: 57, w: 78 } },
          beats: { from: 0.04, to: 0.98, overlap: 0.15 },
          enter: approach(0, 0.24),
          exit: pass(0.82, 1),
        },
        ...stars(6),
      ],
    },
    {
      id: 'gallery',
      length: 1,
      // About a screen per pair of photographs, so no pair is scrolled past.
      perBeat: 1.3,
      rest: 0.2,
      camera: wheel(0.8, 0.03),
      transition: flyThrough(2, 50),
      layers: [
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 9, w: 60 }, portrait: { x: 50, y: 7, w: 88 } },
          enter: appear(0, 0.06),
        },
        {
          id: 'window-a',
          box: {
            landscape: { x: 33, y: 56, w: 22, aspect: 0.66 },
            portrait: { x: 29, y: 41, w: 46, aspect: 0.62, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: eclipse(0, 0.3),
          exit: setBelow(0.74, 1),
          drift: { y: -3 },
        },
        {
          id: 'window-b',
          box: {
            landscape: { x: 67, y: 54, w: 22, aspect: 0.66 },
            portrait: { x: 72, y: 64, w: 46, aspect: 0.62, fitHeight: true },
          },
          beats: { from: 0.14, to: 0.8, overlap: 0.2 },
          enter: eclipse(0, 0.3),
          exit: setBelow(0.74, 1),
          drift: { y: 3 },
        },
        // An odd photo at the end, on its own in the middle.
        {
          id: 'window-solo',
          box: {
            landscape: { x: 50, y: 56, w: 22, aspect: 0.66 },
            portrait: { x: 50, y: 52, w: 70, aspect: 0.62, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: eclipse(0, 0.3),
          exit: setBelow(0.74, 1),
        },
        ...stars(7),
      ],
    },
    {
      id: 'invitation',
      length: 1.7,
      rest: 1,
      camera: { from: { zoom: 1.1, rotate: -1 }, to: { zoom: 1 }, ease: 'gentle' },
      layers: [
        {
          id: 'aura',
          box: {
            landscape: { x: 50, y: 38, w: 36, aspect: 1 },
            portrait: { x: 50, y: 37, w: 108, aspect: 1 },
          },
          enter: orbitIn(0.02, 0.36),
          drift: { rotate: 15 },
        },
        {
          id: 'reply',
          box: { landscape: { x: 50, y: 38, w: 27 }, portrait: { x: 50, y: 37, w: 74 } },
          enter: approach(0.06, 0.32),
        },
        // On phones, clear of the music button in the bottom corner, even on a short screen.
        {
          id: 'closing',
          box: { landscape: { x: 50, y: 82, w: 56 }, portrait: { x: 50, y: 76, w: 88 } },
          enter: approach(0.24, 0.5),
        },
        ...stars(8),
      ],
    },
  ],
});
