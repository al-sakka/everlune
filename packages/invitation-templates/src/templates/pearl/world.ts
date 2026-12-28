import { defineScrollWorld } from '@everlune/invitation-core';

/**
 * Pearl — "the dive". Everything is buoyant: text floats up and on towards the surface,
 * photographs surface with a slow sway, tides cross at their own pace and each scene sinks past to
 * reveal the next, deeper one.
 *
 * Coordinates are stage percentages; `portrait` boxes and motions recompose every scene for
 * phones. Scene ids, sections, beats and pacing follow the shared invitation narrative.
 */

type Motion = {
  readonly preset: 'fade' | 'rise' | 'drop' | 'zoom-in' | 'zoom-out' | 'iris';
  readonly from: number;
  readonly to: number;
  readonly ease?: 'gentle' | 'out' | 'in' | 'cinematic' | 'linear' | 'linger';
  readonly amount?: number;
};

const clear = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'gentle' });
/** Buoyant: text drifts up into place… */
const float = (from: number, to: number): Motion => ({
  preset: 'rise',
  from,
  to,
  ease: 'gentle',
  amount: 9,
});
/** …and on, towards the surface. */
const surface = (from: number, to: number): Motion => ({
  preset: 'drop',
  from,
  to,
  ease: 'in',
  amount: 11,
});
const buoy = (from: number, to: number): Motion => ({
  preset: 'rise',
  from,
  to,
  ease: 'out',
  amount: 16,
});
const swell = (from: number, to: number): Motion => ({
  preset: 'zoom-in',
  from,
  to,
  ease: 'out',
  amount: 0.3,
});
const openShell = (from: number, to: number): Motion => ({ preset: 'iris', from, to, ease: 'out' });
const dissolve = (from: number, to: number): Motion => ({ preset: 'fade', from, to, ease: 'in' });

/** Sinking deeper: this scene lifts away as the next rises from below. */
const deeper = { type: 'rise', length: 0.85 } as const;
/** Through the ring of pearls. */
const through = (strength: number, y: number) =>
  ({ type: 'zoom', length: 0.8, strength, origin: { x: 50, y } }) as const;
const blur = { type: 'dissolve', length: 0.8 } as const;

const head = { landscape: { x: 50, y: 13, w: 64 }, portrait: { x: 50, y: 10, w: 88 } } as const;

/** Sinking slowly, swayed by the current. */
const sink = (depth: number, sway = 0.6) =>
  ({
    from: { y: -depth / 2, x: -sway, rotate: -sway / 2 },
    to: { y: depth / 2, x: sway, rotate: sway / 2 },
    ease: 'linear',
  }) as const;

/** Bubbles rising through the side margins, each with a slight wobble. Deterministic positions. */
export const BUBBLES = 5;
const bubbles = (seed: number) =>
  Array.from({ length: BUBBLES }, (_, index) => {
    const k = (seed * 7 + index * 5) % 17;
    const x = (index + seed) % 2 === 0 ? 2.5 + (k % 5) : 97.5 - (k % 5);
    const y = 36 + ((k * 11) % 54);
    return {
      id: `mote-${String(index + 1)}`,
      box: {
        landscape: { x, y, w: 1 + (k % 4) * 0.35, aspect: 1 },
        portrait: { x, y, w: 2 + (k % 4) * 0.9, aspect: 1 },
      },
      drift: { x: k % 2 === 0 ? 1.2 : -1.2, y: -26 - (k % 4) * 8, ease: 'linear' as const },
    };
  });

/** Draped pearls above and coral below; both drift apart as the guest dives in. */
const corners = [
  {
    id: 'corner-1',
    box: {
      landscape: { x: 10, y: 10, w: 22, aspect: 1.78 },
      portrait: { x: 19, y: 4.5, w: 46, aspect: 1.78 },
    },
    exit: { preset: 'drop', from: 0.1, to: 0.75, ease: 'in', amount: 24 },
  },
  {
    id: 'corner-2',
    box: {
      landscape: { x: 90, y: 10, w: 22, aspect: 1.78 },
      portrait: { x: 81, y: 4.5, w: 46, aspect: 1.78 },
    },
    exit: { preset: 'drop', from: 0.06, to: 0.7, ease: 'in', amount: 24 },
  },
  {
    id: 'corner-3',
    box: {
      landscape: { x: 6, y: 88, w: 14, aspect: 1 },
      portrait: { x: 7, y: 93, w: 32, aspect: 1 },
    },
    exit: { preset: 'slide-start', from: 0.1, to: 0.8, ease: 'in', amount: 26 },
  },
  {
    id: 'corner-4',
    box: {
      landscape: { x: 95, y: 90, w: 12, aspect: 1 },
      portrait: { x: 95, y: 94, w: 26, aspect: 1 },
    },
    exit: { preset: 'slide-end', from: 0.12, to: 0.8, ease: 'in', amount: 26 },
  },
] as const;

/** The tide: two swells crossing along the foot of every scene. */
const ground = [
  {
    id: 'ground-1',
    box: { landscape: { x: 50, y: 95, w: 130, h: 26 }, portrait: { x: 50, y: 96, w: 230, h: 17 } },
    drift: { landscape: { x: 8, y: -1 }, portrait: { x: 34, y: -1 } },
  },
  {
    id: 'ground-2',
    box: { landscape: { x: 50, y: 99, w: 140, h: 24 }, portrait: { x: 50, y: 99, w: 260, h: 15 } },
    drift: { landscape: { x: -10 }, portrait: { x: -44 } },
  },
] as const;

const opening = (withPhoto: boolean) =>
  ({
    id: withPhoto ? 'opening-photo' : 'opening',
    length: 1.7,
    rest: 0,
    camera: { from: {}, to: { y: 6, zoom: 1.04 }, ease: 'linear' },
    transition: deeper,
    layers: [
      ...ground,

      {
        id: 'glow',
        box: withPhoto
          ? {
              landscape: { x: 69, y: 48, w: 60, aspect: 1 },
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
                landscape: { x: 69, y: 48, w: 31, aspect: 1 },
                portrait: { x: 50, y: 27, w: 66, aspect: 1, fitHeight: true },
              },
              drift: { y: -1.5, rotate: 1 },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 31, y: 24, w: 46 }, portrait: { x: 50, y: 49, w: 88 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 31, y: 44, w: 48 }, portrait: { x: 50, y: 61.5, w: 92 } },
            },
            {
              id: 'invite',
              box: { landscape: { x: 31, y: 62, w: 38 }, portrait: { x: 50, y: 74, w: 80 } },
            },
            {
              id: 'meta',
              box: { landscape: { x: 31, y: 72, w: 44 }, portrait: { x: 50, y: 82, w: 74 } },
            },
            {
              id: 'tagline',
              box: { landscape: { x: 31, y: 82, w: 38 }, portrait: { x: 50, y: 94, w: 70 } },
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
              drift: { rotate: 10 },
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
      ...bubbles(1),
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
      enter: float(0.08, 0.3),
      exit: surface(0.72, 0.92),
    },
    {
      id: `mark${suffix}`,
      box: {
        landscape: { x: 50, y: 32, w: 9, aspect: 1.22 },
        portrait: { x: 50, y: 34, w: 25, aspect: 1.22 },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: openShell(0, 0.3),
      exit: dissolve(0.76, 0.96),
      drift: { rotate: 5 },
    },
    {
      id: `milestone${suffix}`,
      box: { landscape: { x: 50, y: 58, w: 46 }, portrait: { x: 50, y: 54, w: 76 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: float(0.16, 0.38),
      exit: surface(0.72, 0.92),
    },
    // A milestone with a photo: the picture beside (landscape) or above (portrait) its text,
    // in the same beat slot as a plain milestone.
    {
      id: `snap${suffix}`,
      box: {
        landscape: { x: 32, y: 55, w: 23, aspect: 0.82 },
        portrait: { x: 50, y: 38, w: 58, aspect: 0.82, fitHeight: true },
      },
      beats: { ...milestones, overlap: 0.22 },
      enter: buoy(0.04, 0.32),
      exit: surface(0.72, 0.94),
      drift: { rotate: 1.5, y: -1 },
    },
    {
      id: `moment${suffix}`,
      box: { landscape: { x: 66, y: 56, w: 36 }, portrait: { x: 50, y: 71, w: 72 } },
      beats: { ...milestones, overlap: 0.22 },
      enter: float(0.16, 0.38),
      exit: surface(0.72, 0.92),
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
        landscape: { x: 30, y: 54, w: 32, aspect: 1.2 },
        portrait: { x: 50, y: 34, w: 78, aspect: 1.2, fitHeight: true },
      },
      enter: buoy(0.02, paragraphs.from + 0.05),
      ...(leaves ? { exit: surface(paragraphs.to - 0.06, paragraphs.to - 0.015) } : {}),
      drift: { rotate: 1 },
    },
    {
      id: `para-under${suffix}`,
      box: { landscape: { x: 69, y: 54, w: 38 }, portrait: { x: 50, y: 73, w: 72 } },
      beats: { ...paragraphs, overlap: 0.22 },
      enter: float(0.08, 0.3),
      exit: surface(0.72, 0.92),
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
    camera: sink(6),
    transition: deeper,
    layers: [
      ...ground,

      { id: 'heading', box: head, enter: clear(0.02, 0.16) },
      ...(withIntro
        ? ([
            {
              id: 'halo',
              // The introduction sits inside the ornament's clear centre.
              box: {
                landscape: { x: 50, y: 52, w: 34, aspect: 1 },
                portrait: { x: 50, y: 49, w: 88, aspect: 1 },
              },
              enter: swell(0.02, 0.2),
              exit: { preset: 'drop', from: 0.3, to: 0.4, ease: 'in', amount: 20 },
              drift: { rotate: 18 },
            },
            {
              id: 'intro',
              box: { landscape: { x: 50, y: 52, w: 20 }, portrait: { x: 50, y: 49, w: 54 } },
              enter: float(0.05, 0.22),
              exit: dissolve(0.3, 0.36),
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
          landscape: buoy(o(0.36), o(0.52)),
          portrait: buoy(o(0.33), o(0.41)),
        },
        exit: { portrait: surface(o(0.55), o(0.61)) },
        drift: { y: -1.5, rotate: -1.5 },
      },
      {
        id: 'about-1',
        box: { landscape: { x: 29, y: 78, w: 30 }, portrait: { x: 50, y: 66, w: 88 } },
        enter: { landscape: float(o(0.4), o(0.54)), portrait: float(o(0.35), o(0.43)) },
        exit: { portrait: surface(o(0.55), o(0.61)) },
      },
      {
        id: 'photo-2',
        box: {
          landscape: { x: 71, y: 41, w: 21, aspect: 1 },
          portrait: { x: 50, y: 36, w: 66, aspect: 1, fitHeight: true },
        },
        enter: {
          landscape: buoy(o(0.4), o(0.56)),
          portrait: buoy(o(0.6), o(0.68)),
        },
        drift: { y: -1.5, rotate: 1.5 },
      },
      {
        id: 'about-2',
        box: { landscape: { x: 71, y: 78, w: 30 }, portrait: { x: 50, y: 66, w: 88 } },
        enter: { landscape: float(o(0.44), o(0.58)), portrait: float(o(0.62), o(0.7)) },
      },
      ...bubbles(2),
    ],
  } as const;
};

export const pearlWorld = defineScrollWorld({
  id: 'pearl',
  version: '1.0.0',
  settings: { depth: { back: 0.35, mid: 1, front: 2.2 } },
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
      camera: sink(14, 0),
      transition: blur,
      layers: [
        ...ground,

        // In the margin: the captions never cross it.
        {
          id: 'path',
          box: {
            landscape: { x: 12, y: 50, w: 16, h: 150 },
            portrait: { x: 3, y: 50, w: 26, h: 150 },
          },
        },
        { id: 'heading', box: head, enter: clear(0, 0.06) },
        // Paragraphs are few, moments and milestones many: share the scene so beats pace evenly.
        ...storyLayers({ from: 0.05, to: 0.36 }, { from: 0.34, to: 0.9 }, ''),
        ...storyLayers({ from: 0.05, to: 0.88 }, { from: 0.05, to: 0.88 }, '-solo'),
        ...childhoodLayers({ from: 0.05, to: 0.36 }, '', true),
        ...childhoodLayers({ from: 0.05, to: 0.88 }, '-solo', false),
        ...bubbles(3),
      ],
    },
    {
      id: 'countdown',
      length: 1.6,
      rest: 0.5,
      camera: { from: { zoom: 1.08, y: -4 }, to: { zoom: 1, y: 3 }, ease: 'gentle' },
      transition: through(2.6, 50),
      layers: [
        ...ground,

        // The timer sits inside the dial's clear centre; heading above it and date below.
        {
          id: 'dial',
          box: {
            landscape: { x: 50, y: 50, w: 34, aspect: 1 },
            portrait: { x: 50, y: 49, w: 94, aspect: 1 },
          },
          enter: swell(0.02, 0.3),
          drift: { rotate: 36 },
        },
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 11.5, w: 60 }, portrait: { x: 50, y: 15, w: 86 } },
          enter: clear(0.04, 0.2),
        },
        {
          id: 'timer',
          box: { landscape: { x: 50, y: 50, w: 28 }, portrait: { x: 50, y: 49, w: 72 } },
          enter: swell(0.1, 0.34),
        },
        {
          id: 'date',
          box: { landscape: { x: 50, y: 89, w: 60 }, portrait: { x: 50, y: 81, w: 86 } },
          enter: clear(0.24, 0.4),
        },
        ...bubbles(4),
      ],
    },
    {
      id: 'celebration',
      // On phones the date and the venue arrive in turn, each with about a screen of its own.
      length: 3.6,
      rest: 0.62,
      camera: sink(5),
      transition: deeper,
      layers: [
        ...ground,

        { id: 'heading', box: head, enter: clear(0.02, 0.14) },
        {
          id: 'when',
          box: { landscape: { x: 30, y: 56, w: 34 }, portrait: { x: 50, y: 55, w: 88 } },
          enter: { landscape: buoy(0.04, 0.28), portrait: buoy(0.02, 0.18) },
          exit: { portrait: surface(0.36, 0.44) },
          drift: { landscape: { y: -1.5 }, portrait: {} },
        },
        {
          id: 'where',
          box: { landscape: { x: 70, y: 56, w: 34 }, portrait: { x: 50, y: 55, w: 88 } },
          enter: { landscape: buoy(0.12, 0.36), portrait: buoy(0.46, 0.6) },
          drift: { landscape: { y: 1.5 }, portrait: {} },
        },
        ...bubbles(5),
      ],
    },
    {
      id: 'schedule',
      length: 0.9,
      perBeat: 1,
      rest: 0.2,
      camera: sink(6, 0.3),
      transition: blur,
      layers: [
        ...ground,

        {
          id: 'stem',
          box: { landscape: { x: 50, y: 57, w: 1, h: 62 }, portrait: { x: 9, y: 55, w: 3, h: 64 } },
          enter: { preset: 'reveal-down', from: 0, to: 0.2, ease: 'out' },
        },
        { id: 'heading', box: head, enter: clear(0, 0.08) },
        {
          id: 'items',
          box: { landscape: { x: 50, y: 56, w: 62 }, portrait: { x: 54, y: 55, w: 78 } },
          beats: { from: 0.04, to: 0.98, overlap: 0.15 },
          enter: float(0, 0.24),
          exit: surface(0.82, 1),
        },
        ...bubbles(6),
      ],
    },
    {
      id: 'gallery',
      length: 1,
      // About a screen per pair of photographs, so no pair is scrolled past.
      perBeat: 1.3,
      rest: 0.2,
      camera: sink(8),
      transition: deeper,
      layers: [
        ...ground,

        {
          id: 'heading',
          box: { landscape: { x: 50, y: 9, w: 60 }, portrait: { x: 50, y: 7, w: 88 } },
          enter: clear(0, 0.06),
        },
        {
          id: 'window-a',
          box: {
            landscape: { x: 31, y: 53, w: 26, aspect: 0.82 },
            portrait: { x: 34, y: 34, w: 58, aspect: 0.82, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: buoy(0, 0.3),
          exit: surface(0.74, 1),
          drift: { y: -4, rotate: -2 },
        },
        {
          id: 'window-b',
          box: {
            landscape: { x: 69, y: 57, w: 24, aspect: 0.82 },
            portrait: { x: 65, y: 68, w: 58, aspect: 0.82, fitHeight: true },
          },
          beats: { from: 0.14, to: 0.8, overlap: 0.2 },
          enter: buoy(0, 0.3),
          exit: surface(0.74, 1),
          drift: { y: -2, rotate: 2 },
        },
        // An odd photo at the end, on its own in the middle.
        {
          id: 'window-solo',
          box: {
            landscape: { x: 50, y: 53, w: 26, aspect: 0.82 },
            portrait: { x: 50, y: 52, w: 70, aspect: 0.82, fitHeight: true },
          },
          beats: { from: 0.12, to: 0.78, overlap: 0.2 },
          enter: buoy(0, 0.3),
          exit: surface(0.74, 1),
        },
        ...bubbles(7),
      ],
    },
    {
      id: 'invitation',
      length: 1.7,
      rest: 1,
      camera: { from: { y: -5, zoom: 1.04 }, to: {}, ease: 'gentle' },
      layers: [
        ...ground,

        {
          id: 'aura',
          box: {
            landscape: { x: 50, y: 38, w: 36, aspect: 1 },
            portrait: { x: 50, y: 37, w: 112, aspect: 1 },
          },
          enter: swell(0.02, 0.36),
          drift: { rotate: 15 },
        },
        {
          id: 'reply',
          box: { landscape: { x: 50, y: 38, w: 27 }, portrait: { x: 50, y: 37, w: 74 } },
          enter: float(0.06, 0.32),
        },
        // On phones, clear of the music button in the bottom corner, even on a short screen.
        {
          id: 'closing',
          box: { landscape: { x: 50, y: 82, w: 56 }, portrait: { x: 50, y: 75, w: 88 } },
          enter: float(0.24, 0.5),
        },
        ...bubbles(8),
      ],
    },
  ],
});
