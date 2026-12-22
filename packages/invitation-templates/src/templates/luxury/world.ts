import { defineScrollWorld } from '@everlune/invitation-core';

/**
 * Luxury — "cinematic romance". A slow night-time journey through a candlelit evening: deep
 * ink grounds, gold hairlines and engraved ornaments, light sweeping across the frame and dust
 * drifting in the foreground. Everything arrives from depth — portraits, numerals and
 * photographs travel towards the camera — and hand-overs are long zooms through the scene,
 * slow dissolves and a single hard cut. Scenes are longer than Minimalist's: the pace is
 * deliberate, each composition is allowed to breathe.
 *
 * Coordinates are stage percentages; `portrait` boxes and motions recompose for phones.
 */

const fade = (from: number, to: number, ease: 'gentle' | 'in' | 'linear' = 'gentle') =>
  ({ preset: 'fade', from, to, ease }) as const;
const rise = (from: number, to: number, amount = 4) =>
  ({ preset: 'rise', from, to, ease: 'out', amount }) as const;
/** From the depths: small and transparent, travelling towards the camera. */
const emerge = (from: number, to: number, amount = 0.35) =>
  ({ preset: 'zoom-in', from, to, ease: 'out', amount }) as const;
/** Past the camera: growing and fading out. */
const pass = (from: number, to: number, amount = 0.3) =>
  ({ preset: 'zoom-out', from, to, ease: 'in', amount }) as const;
const draw = (from: number, to: number) =>
  ({ preset: 'reveal-start', from, to, ease: 'cinematic' }) as const;

/** Full-stage frame (double gold hairline with engraved corners). */
const frame = (enter?: ReturnType<typeof fade>) =>
  ({
    id: 'frame',
    box: { landscape: { x: 50, y: 50, w: 95, h: 92 }, portrait: { x: 50, y: 50, w: 92, h: 95 } },
    ...(enter ? { enter } : {}),
  }) as const;

/** Gold light sweeping across the stage once per scene. */
const sweep = (from = 0, to = 1) =>
  ({
    id: 'sweep',
    box: {
      landscape: { x: 50, y: 50, w: 34, h: 160, rotate: 18 },
      portrait: { x: 50, y: 50, w: 70, h: 140, rotate: 14 },
    },
    drift: { x: 200, from, to, ease: 'linear' },
  }) as const;

/** Dust in the foreground plane, rising slowly (parallax against the camera). */
const dust = {
  id: 'dust',
  box: { x: 50, y: 50, w: 110, h: 120 },
  drift: { y: -14, ease: 'linear' },
} as const;

const glow = (x = 50, y = 46) =>
  ({
    id: 'glow',
    box: { landscape: { x, y, w: 90, h: 130 }, portrait: { x: 50, y, w: 180, h: 90 } },
    drift: { zoom: 0.18, ease: 'linear' },
  }) as const;

const heading = (y = 15) =>
  ({
    id: 'heading',
    box: { landscape: { x: 50, y, w: 70 }, portrait: { x: 50, y: y - 3, w: 88 } },
    enter: rise(0.02, 0.16, 3),
  }) as const;

const ornament = (y = 23) =>
  ({
    id: 'ornament',
    box: { landscape: { x: 50, y, w: 16 }, portrait: { x: 50, y: y - 4, w: 46 } },
    enter: draw(0.06, 0.22),
  }) as const;

const storyLayers = (
  pages: { from: number; to: number },
  moments: { from: number; to: number },
  suffix: string,
) =>
  [
    {
      id: `chapter${suffix}`,
      box: { landscape: { x: 50, y: 55, w: 48 }, portrait: { x: 50, y: 55, w: 86 } },
      beats: { ...pages, overlap: 0.15 },
      enter: emerge(0, 0.26, 0.08),
      exit: fade(0.76, 0.96, 'in'),
    },
    {
      id: `mark${suffix}`,
      box: { landscape: { x: 50, y: 52, w: 80 }, portrait: { x: 50, y: 40, w: 100 } },
      beats: { ...moments, overlap: 0.15 },
      enter: emerge(0, 0.34, 0.4),
      exit: pass(0.72, 0.96, 0.4),
      drift: { zoom: 0.08 },
    },
    {
      id: `moment${suffix}`,
      box: { landscape: { x: 50, y: 58, w: 46 }, portrait: { x: 50, y: 62, w: 86 } },
      beats: { ...moments, overlap: 0.15 },
      enter: rise(0.14, 0.38),
      exit: fade(0.72, 0.92, 'in'),
    },
    // A milestone with a photo: the photograph emerges from depth in a gold arch, its caption
    // beside it (landscape) or beneath it (portrait). Same beat timing as `moment`.
    {
      id: `moment-photo${suffix}`,
      box: {
        landscape: { x: 35, y: 58, w: 22, h: 66 },
        portrait: { x: 50, y: 43, w: 58, h: 38 },
      },
      beats: { ...moments, overlap: 0.15 },
      enter: emerge(0.02, 0.34, 0.25),
      exit: pass(0.72, 0.96, 0.2),
      drift: { zoom: 0.05 },
    },
    {
      id: `moment-pictured${suffix}`,
      box: { landscape: { x: 64, y: 58, w: 32 }, portrait: { x: 50, y: 77, w: 86 } },
      beats: { ...moments, overlap: 0.15 },
      enter: rise(0.16, 0.4),
      exit: fade(0.72, 0.92, 'in'),
    },
  ] as const;

const prologue = (withPhoto: boolean) =>
  ({
    id: withPhoto ? 'prologue-photo' : 'prologue',
    length: 2,
    rest: 0,
    camera: {
      landscape: { from: { zoom: 1 }, to: { zoom: 1.12, y: -1 }, ease: 'linear' },
      portrait: { from: { zoom: 1 }, to: { zoom: 1.1 }, ease: 'linear' },
    },
    transition: {
      type: 'zoom',
      length: 1,
      strength: 2.8,
      origin: withPhoto ? { x: 30, y: 48 } : { x: 50, y: 46 },
    },
    layers: [
      glow(withPhoto ? 30 : 50, 46),
      frame(),
      sweep(0, 1),
      dust,
      ...(withPhoto
        ? ([
            {
              id: 'portal',
              box: {
                landscape: { x: 29, y: 52, w: 29, h: 80 },
                portrait: { x: 50, y: 28, w: 66, h: 44 },
              },
              drift: { zoom: 0.06, ease: 'linear' },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 66, y: 20, w: 44 }, portrait: { x: 50, y: 56, w: 86 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 66, y: 39, w: 52 }, portrait: { x: 50, y: 66, w: 92 } },
            },
            {
              id: 'families',
              box: { landscape: { x: 66, y: 54, w: 46 }, portrait: { x: 50, y: 76, w: 86 } },
            },
            {
              id: 'date',
              box: { landscape: { x: 66, y: 68, w: 44 }, portrait: { x: 50, y: 84, w: 88 } },
            },
            {
              id: 'venue',
              box: { landscape: { x: 66, y: 81, w: 44 }, portrait: { x: 50, y: 92, w: 86 } },
            },
          ] as const)
        : ([
            {
              id: 'crest',
              box: { landscape: { x: 50, y: 15, w: 14 }, portrait: { x: 50, y: 15, w: 44 } },
            },
            {
              id: 'eyebrow',
              box: { landscape: { x: 50, y: 25, w: 52 }, portrait: { x: 50, y: 25, w: 84 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 50, y: 42, w: 88 }, portrait: { x: 50, y: 43, w: 92 } },
            },
            {
              id: 'families',
              box: { landscape: { x: 50, y: 57, w: 70 }, portrait: { x: 50, y: 59, w: 86 } },
            },
            {
              id: 'date',
              box: { landscape: { x: 50, y: 70, w: 50 }, portrait: { x: 50, y: 72, w: 88 } },
            },
            {
              id: 'venue',
              box: { landscape: { x: 50, y: 82, w: 60 }, portrait: { x: 50, y: 84, w: 86 } },
            },
          ] as const)),
    ],
  }) as const;

/**
 * The couple meeting from the depths. With an introduction, its words come first and rush past
 * the camera before the portraits emerge; without one, the portraits arrive straight away.
 */
const couple = (withIntro: boolean) => {
  // Timings are written for the full scene (intro first, then the partners). Without the
  // intro the partner timings are mapped onto the shorter scene. Every content layer is whole
  // between the two hand-overs; on phones the partners take turns (portrait 1, then 2).
  const t = (u: number) =>
    withIntro ? u : Math.round((0.18 + ((u - 0.38) * 0.48) / 0.37) * 1000) / 1000;
  return {
    id: withIntro ? 'couple' : 'couple-brief',
    length: withIntro ? 3.6 : 2.8,
    rest: withIntro ? 0.7 : 0.6,
    camera: {
      landscape: { from: { zoom: 1.06 }, to: { zoom: 1 }, ease: 'linear' },
      portrait: { from: { zoom: 1.05 }, to: { zoom: 1 }, ease: 'linear' },
    },
    transition: { type: 'zoom', length: 1, strength: 2 },
    layers: [
      glow(50, 44),
      dust,
      heading(11),
      {
        id: 'blessing',
        box: { landscape: { x: 50, y: 18, w: 60 }, portrait: { x: 50, y: 14, w: 86 } },
        enter: fade(0.06, 0.2),
      },
      {
        id: 'intro',
        box: { landscape: { x: 50, y: 50, w: 50 }, portrait: { x: 50, y: 50, w: 86 } },
        enter: emerge(0.16, 0.25, 0.1),
        exit: pass(0.34, 0.4, 0.25),
      },
      {
        id: 'ampersand',
        box: { x: 50, y: 43, w: 12 },
        hide: 'portrait',
        enter: emerge(t(0.52), t(0.64), 0.6),
      },
      {
        id: 'portrait-1',
        box: {
          landscape: { x: 32, y: 43, w: 16, aspect: 0.75 },
          portrait: { x: 50, y: 34, w: 54, aspect: 0.75 },
        },
        enter: {
          landscape: emerge(t(0.4), t(0.54), 0.6),
          portrait: emerge(t(0.4), t(0.47), 0.6),
        },
        exit: { portrait: pass(t(0.58), t(0.62)) },
        drift: { landscape: { x: 3 }, portrait: { zoom: 0.04 } },
      },
      {
        id: 'about-1',
        box: { landscape: { x: 32, y: 78, w: 28 }, portrait: { x: 50, y: 74, w: 88 } },
        enter: { landscape: rise(t(0.46), t(0.58)), portrait: rise(t(0.42), t(0.49)) },
        exit: { portrait: fade(t(0.57), t(0.61), 'in') },
      },
      {
        id: 'portrait-2',
        box: {
          landscape: { x: 68, y: 43, w: 16, aspect: 0.75 },
          portrait: { x: 50, y: 34, w: 54, aspect: 0.75 },
        },
        enter: {
          landscape: emerge(t(0.42), t(0.56), 0.6),
          portrait: emerge(t(0.62), t(0.68), 0.6),
        },
        drift: { landscape: { x: -3 }, portrait: { zoom: 0.04 } },
      },
      {
        id: 'about-2',
        box: { landscape: { x: 68, y: 78, w: 28 }, portrait: { x: 50, y: 74, w: 88 } },
        enter: { landscape: rise(t(0.5), t(0.62)), portrait: rise(t(0.64), t(0.7)) },
      },
    ],
  } as const;
};

export const luxuryWorld = defineScrollWorld({
  id: 'luxury',
  version: '2.0.0',
  settings: { depth: { back: 0.35, mid: 1, front: 1.9 } },
  scenes: [
    prologue(false),
    prologue(true),
    {
      id: 'countdown',
      length: 1.9,
      rest: 0.5,
      camera: {
        landscape: { from: { zoom: 1.08 }, to: { zoom: 1 }, ease: 'gentle' },
        portrait: { from: { zoom: 1.08 }, to: { zoom: 1 }, ease: 'gentle' },
      },
      transition: { type: 'dissolve', length: 0.9 },
      layers: [
        glow(50, 50),
        {
          id: 'numeral',
          box: { landscape: { x: 50, y: 50, w: 70 }, portrait: { x: 50, y: 50, w: 130 } },
          drift: { zoom: 0.12 },
        },
        dust,
        heading(24),
        {
          id: 'timer',
          box: { landscape: { x: 50, y: 49, w: 80 }, portrait: { x: 50, y: 49, w: 94 } },
          enter: emerge(0.06, 0.4, 0.5),
        },
        {
          id: 'ornament',
          box: { landscape: { x: 50, y: 67, w: 18 }, portrait: { x: 50, y: 66, w: 50 } },
          enter: draw(0.3, 0.5),
        },
        {
          id: 'when',
          box: { landscape: { x: 50, y: 75, w: 60 }, portrait: { x: 50, y: 74, w: 88 } },
          enter: fade(0.36, 0.52),
        },
      ],
    },
    couple(true),
    couple(false),
    {
      id: 'story',
      length: 1,
      perBeat: 1.1,
      rest: 0.14,
      camera: {
        landscape: { from: { zoom: 1 }, to: { zoom: 1.06 }, ease: 'linear' },
        portrait: { from: { zoom: 1 }, to: { zoom: 1.04 }, ease: 'linear' },
      },
      transition: { type: 'dissolve', length: 1 },
      layers: [
        glow(50, 54),
        dust,
        heading(14),
        ornament(21),
        ...storyLayers({ from: 0.05, to: 0.52 }, { from: 0.5, to: 0.9 }, ''),
        ...storyLayers({ from: 0.05, to: 0.9 }, { from: 0.05, to: 0.9 }, '-solo'),
      ],
    },
    {
      id: 'ceremony',
      length: 2.2,
      rest: 0.55,
      camera: {
        landscape: { from: { zoom: 0.94 }, to: { zoom: 1.02 }, ease: 'gentle' },
        portrait: { from: { zoom: 0.95 }, to: { zoom: 1.02 }, ease: 'gentle' },
      },
      transition: { type: 'zoom', length: 1, strength: 2.2 },
      layers: [
        glow(50, 50),
        sweep(0.1, 0.9),
        {
          id: 'card',
          box: {
            landscape: { x: 50, y: 52, w: 54, h: 84 },
            portrait: { x: 50, y: 52, w: 92, h: 90 },
          },
          enter: { preset: 'reveal-down', from: 0.02, to: 0.24, ease: 'cinematic' },
        },
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 17, w: 48 }, portrait: { x: 50, y: 13, w: 84 } },
          enter: fade(0.12, 0.26),
        },
        {
          id: 'date',
          box: { landscape: { x: 50, y: 46, w: 48 }, portrait: { x: 50, y: 40, w: 86 } },
          enter: emerge(0.16, 0.36, 0.15),
        },
        {
          id: 'extra',
          box: { landscape: { x: 50, y: 77, w: 44 }, portrait: { x: 50, y: 74, w: 82 } },
          enter: rise(0.28, 0.46),
        },
      ],
    },
    {
      id: 'schedule',
      length: 1,
      perBeat: 1.1,
      rest: 0.22,
      camera: {
        landscape: { from: { y: -2 }, to: { y: 2 }, ease: 'linear' },
        portrait: { from: { y: -1 }, to: { y: 1 }, ease: 'linear' },
      },
      transition: { type: 'veil', length: 0.6 },
      layers: [
        glow(50, 60),
        dust,
        heading(14),
        ornament(21),
        {
          id: 'spine',
          box: {
            landscape: { x: 50, y: 61, w: 1, h: 66 },
            portrait: { x: 50, y: 60, w: 1, h: 66 },
          },
          enter: { preset: 'reveal-down', from: 0.04, to: 0.2, ease: 'cinematic' },
        },
        {
          id: 'items',
          box: { landscape: { x: 50, y: 60, w: 64 }, portrait: { x: 50, y: 60, w: 90 } },
          beats: { from: 0.06, to: 0.98, overlap: 0.15 },
          enter: emerge(0, 0.24, 0.06),
          exit: fade(0.8, 0.98, 'in'),
        },
      ],
    },
    {
      id: 'venue',
      length: 2,
      rest: 0.5,
      camera: {
        landscape: { from: { zoom: 1 }, to: { zoom: 1.12, y: -1 }, ease: 'linear' },
        portrait: { from: { zoom: 1 }, to: { zoom: 1.1 }, ease: 'linear' },
      },
      transition: { type: 'dissolve', length: 1 },
      layers: [
        glow(50, 40),
        {
          id: 'horizon',
          box: {
            landscape: { x: 50, y: 88, w: 140, h: 40 },
            portrait: { x: 50, y: 90, w: 220, h: 30 },
          },
        },
        dust,
        heading(16),
        {
          id: 'crest',
          box: { landscape: { x: 50, y: 25, w: 14 }, portrait: { x: 50, y: 22, w: 44 } },
          enter: draw(0.04, 0.2),
        },
        {
          id: 'place',
          box: { landscape: { x: 50, y: 42, w: 70 }, portrait: { x: 50, y: 42, w: 90 } },
          enter: { preset: 'reveal-up', from: 0.08, to: 0.28, ease: 'out' },
        },
        {
          id: 'directions',
          box: { landscape: { x: 50, y: 64, w: 50 }, portrait: { x: 50, y: 64, w: 86 } },
          enter: rise(0.2, 0.38),
        },
      ],
    },
    {
      id: 'gallery',
      length: 1,
      perBeat: 0.75,
      rest: 0.18,
      camera: {
        landscape: { from: { zoom: 1 }, to: { zoom: 1.05 }, ease: 'linear' },
        portrait: { from: { zoom: 1 }, to: { zoom: 1.05 }, ease: 'linear' },
      },
      transition: { type: 'zoom', length: 1, strength: 2.4 },
      layers: [
        glow(50, 52),
        dust,
        heading(9),
        {
          id: 'photo',
          box: {
            landscape: { x: 50, y: 55, w: 46, h: 74 },
            portrait: { x: 50, y: 53, w: 88, h: 64 },
          },
          beats: { from: 0.14, to: 0.88, overlap: 0.3 },
          enter: emerge(0, 0.3, 0.45),
          exit: pass(0.74, 1, 0.35),
          drift: { zoom: 0.05 },
        },
      ],
    },
    {
      id: 'finale',
      length: 2,
      rest: 1,
      camera: {
        landscape: { from: { zoom: 1.1 }, to: { zoom: 1 }, ease: 'gentle' },
        portrait: { from: { zoom: 1.08 }, to: { zoom: 1 }, ease: 'gentle' },
      },
      layers: [
        glow(50, 50),
        frame(fade(0.3, 0.55)),
        sweep(0.2, 0.95),
        dust,
        {
          id: 'crest',
          box: { landscape: { x: 50, y: 17, w: 16 }, portrait: { x: 50, y: 15, w: 50 } },
          enter: draw(0.04, 0.3),
        },
        {
          id: 'reply',
          box: { landscape: { x: 50, y: 42, w: 56 }, portrait: { x: 50, y: 40, w: 86 } },
          enter: emerge(0.1, 0.34, 0.12),
        },
        {
          id: 'farewell',
          box: { landscape: { x: 50, y: 78, w: 56 }, portrait: { x: 50, y: 78, w: 86 } },
          enter: rise(0.3, 0.52),
        },
        // Without an RSVP the farewell takes the centre of the stage.
        {
          id: 'farewell-solo',
          box: { landscape: { x: 50, y: 54, w: 60 }, portrait: { x: 50, y: 54, w: 88 } },
          enter: emerge(0.1, 0.4, 0.12),
        },
      ],
    },
  ],
});
