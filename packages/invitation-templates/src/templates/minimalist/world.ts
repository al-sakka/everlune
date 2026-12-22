import { defineScrollWorld } from '@everlune/invitation-core';

/**
 * Minimalist — "editorial cinematic". A slow, steady dolly through the pages of a printed
 * invitation: type set large on white, hairlines that draw themselves, photographs framed like
 * magazine plates. Movement is restrained and linear in feel; hand-overs push through the type
 * (zoom), turn the page sideways (pan) or lift it away (rise).
 *
 * Coordinates are stage percentages; `portrait` boxes and motions recompose every scene for
 * phones rather than shrinking the desktop layout.
 */

const head = { x: 50, y: 13, w: 70 } as const;
const headPortrait = { x: 50, y: 10, w: 88 } as const;
const fadeIn = (from: number, to: number) =>
  ({ preset: 'fade', from, to, ease: 'gentle' }) as const;
const rise = (from: number, to: number, amount?: number) =>
  ({ preset: 'rise', from, to, ease: 'out', ...(amount === undefined ? {} : { amount }) }) as const;
const leaveUp = (from: number, to: number) => ({ preset: 'drop', from, to, ease: 'in' }) as const;

/** Story beats: paragraph pages first, then milestones (each owning its share of the scene). */
const storyLayers = (
  paragraphs: { from: number; to: number },
  milestones: { from: number; to: number },
  suffix: string,
) =>
  [
    {
      id: `para${suffix}`,
      box: { landscape: { x: 50, y: 54, w: 50 }, portrait: { x: 50, y: 54, w: 86 } },
      beats: { ...paragraphs, overlap: 0.2 },
      enter: rise(0, 0.22, 4),
      exit: leaveUp(0.8, 1),
    },
    {
      id: `year${suffix}`,
      box: { landscape: { x: 27, y: 52, w: 34 }, portrait: { x: 50, y: 34, w: 88 } },
      beats: { ...milestones, overlap: 0.2 },
      enter: { preset: 'reveal-up', from: 0.12, to: 0.4, ease: 'out' },
      exit: { preset: 'fade', from: 0.66, to: 0.84, ease: 'in' },
    },
    {
      id: `milestone${suffix}`,
      box: { landscape: { x: 64, y: 52, w: 38 }, portrait: { x: 50, y: 60, w: 86 } },
      beats: { ...milestones, overlap: 0.2 },
      enter: rise(0.08, 0.32, 4),
      exit: leaveUp(0.8, 1),
    },
    // A milestone with a photograph: the photo as a framed plate beside (landscape) or above
    // (portrait) its year and text. Same beats, so pictured and plain milestones interleave.
    {
      id: `moment-photo${suffix}`,
      box: {
        landscape: { x: 31, y: 56, w: 22, aspect: 0.8 },
        portrait: { x: 50, y: 41, w: 58, h: 34 },
      },
      beats: { ...milestones, overlap: 0.2 },
      enter: { preset: 'reveal-up', from: 0.06, to: 0.34, ease: 'out' },
      exit: leaveUp(0.8, 1),
      drift: { zoom: 0.04, ease: 'linear' },
    },
    {
      id: `year-pictured${suffix}`,
      box: { landscape: { x: 64, y: 42, w: 40 }, portrait: { x: 50, y: 65, w: 88 } },
      beats: { ...milestones, overlap: 0.2 },
      enter: { preset: 'reveal-up', from: 0.14, to: 0.4, ease: 'out' },
      exit: { preset: 'fade', from: 0.66, to: 0.84, ease: 'in' },
    },
    {
      id: `milestone-pictured${suffix}`,
      box: { landscape: { x: 64, y: 61, w: 40 }, portrait: { x: 50, y: 77, w: 86 } },
      beats: { ...milestones, overlap: 0.2 },
      enter: rise(0.18, 0.4, 4),
      exit: leaveUp(0.8, 1),
    },
  ] as const;

/** The opening: no photograph (centred type) or with the hero photograph as a plate. */
const opening = (withPhoto: boolean) =>
  ({
    id: withPhoto ? 'opening-photo' : 'opening',
    length: 1.5,
    rest: 0,
    camera: {
      landscape: { from: { zoom: 1 }, to: { zoom: 1.08, y: -1 }, ease: 'linear' },
      portrait: { from: { zoom: 1 }, to: { zoom: 1.06 }, ease: 'linear' },
    },
    transition: {
      type: 'zoom',
      length: 0.7,
      strength: 2.4,
      origin: withPhoto ? { x: 30, y: 46 } : { x: 50, y: 46 },
    },
    layers: [
      { id: 'frame', box: { x: 50, y: 50, w: 94, h: 90 } },
      {
        id: 'monogram',
        box: withPhoto
          ? { landscape: { x: 30, y: 48, w: 56 }, portrait: { x: 50, y: 70, w: 110 } }
          : { landscape: { x: 50, y: 48, w: 70 }, portrait: { x: 50, y: 48, w: 120 } },
        drift: { zoom: 0.08, ease: 'linear' },
      },
      ...(withPhoto
        ? ([
            {
              id: 'photo',
              box: {
                landscape: { x: 69, y: 50, w: 38, h: 78 },
                portrait: { x: 50, y: 29, w: 84, h: 44 },
              },
              drift: { zoom: 0.08, ease: 'linear' },
            },
            {
              id: 'kicker',
              box: { landscape: { x: 30, y: 27, w: 46 }, portrait: { x: 50, y: 57, w: 88 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 30, y: 45, w: 50 }, portrait: { x: 50, y: 69, w: 92 } },
            },
            {
              id: 'meta',
              box: { landscape: { x: 30, y: 64, w: 40 }, portrait: { x: 50, y: 82, w: 88 } },
            },
            {
              id: 'tagline',
              box: { landscape: { x: 30, y: 75, w: 42 }, portrait: { x: 50, y: 90, w: 86 } },
            },
          ] as const)
        : ([
            {
              id: 'kicker',
              box: { landscape: { x: 50, y: 18, w: 70 }, portrait: { x: 50, y: 20, w: 88 } },
            },
            {
              id: 'names',
              box: { landscape: { x: 50, y: 44, w: 92 }, portrait: { x: 50, y: 44, w: 94 } },
            },
            {
              id: 'meta',
              box: { landscape: { x: 50, y: 71, w: 80 }, portrait: { x: 50, y: 69, w: 88 } },
            },
            {
              id: 'tagline',
              box: { landscape: { x: 50, y: 81, w: 54 }, portrait: { x: 50, y: 80, w: 86 } },
            },
          ] as const)),
      {
        id: 'cue',
        box: { x: 50, y: 93, w: 20 },
        ...(withPhoto ? { hide: 'portrait' as const } : {}),
        exit: { preset: 'fade', from: 0, to: 0.12, ease: 'linear' },
      },
    ],
  }) as const;

export const minimalistWorld = defineScrollWorld({
  id: 'minimalist',
  version: '2.0.0',
  settings: { depth: { back: 0.4, mid: 1, front: 1.5 } },
  scenes: [
    opening(false),
    opening(true),
    {
      id: 'couple',
      length: 2.4,
      rest: 0.6,
      camera: {
        landscape: { from: { x: -2 }, to: { x: 2 }, ease: 'linear' },
        portrait: { from: { zoom: 1.04 }, to: { zoom: 1 }, ease: 'linear' },
      },
      transition: { type: 'pan', length: 0.9 },
      layers: [
        {
          id: 'heading',
          box: { landscape: head, portrait: headPortrait },
          enter: fadeIn(0.02, 0.16),
        },
        {
          id: 'intro',
          box: { landscape: { x: 50, y: 50, w: 54 }, portrait: { x: 50, y: 50, w: 86 } },
          enter: rise(0.04, 0.18),
          exit: {
            landscape: { preset: 'fade', from: 0.28, to: 0.36, ease: 'in' },
            portrait: { preset: 'fade', from: 0.27, to: 0.32, ease: 'in' },
          },
        },
        {
          id: 'ampersand',
          box: { x: 50, y: 42, w: 10 },
          hide: 'portrait',
          enter: { preset: 'zoom-in', from: 0.44, to: 0.6, ease: 'out', amount: 0.4 },
        },
        {
          id: 'photo-1',
          box: {
            landscape: { x: 29, y: 42, w: 19, aspect: 0.78 },
            portrait: { x: 50, y: 34, w: 58, aspect: 0.8 },
          },
          enter: {
            landscape: { preset: 'slide-start', from: 0.3, to: 0.5, amount: 14, ease: 'out' },
            portrait: { preset: 'rise', from: 0.3, to: 0.38, ease: 'out' },
          },
          exit: { portrait: { preset: 'drop', from: 0.46, to: 0.52, ease: 'in' } },
          drift: { landscape: { y: -2 }, portrait: { zoom: 0.03 } },
        },
        {
          id: 'about-1',
          box: { landscape: { x: 29, y: 78, w: 30 }, portrait: { x: 50, y: 74, w: 88 } },
          enter: {
            landscape: rise(0.38, 0.54, 4),
            portrait: rise(0.32, 0.4, 4),
          },
          exit: { portrait: leaveUp(0.46, 0.52) },
        },
        {
          id: 'photo-2',
          box: {
            landscape: { x: 71, y: 42, w: 19, aspect: 0.78 },
            portrait: { x: 50, y: 34, w: 58, aspect: 0.8 },
          },
          enter: {
            landscape: { preset: 'slide-end', from: 0.32, to: 0.52, amount: 14, ease: 'out' },
            portrait: { preset: 'rise', from: 0.5, to: 0.58, ease: 'out' },
          },
          drift: { landscape: { y: 2 }, portrait: { zoom: 0.03 } },
        },
        {
          id: 'about-2',
          box: { landscape: { x: 71, y: 78, w: 30 }, portrait: { x: 50, y: 74, w: 88 } },
          enter: {
            landscape: rise(0.4, 0.56, 4),
            portrait: rise(0.52, 0.6, 4),
          },
        },
      ],
    },
    {
      id: 'story',
      length: 0.8,
      perBeat: 0.9,
      rest: 0.12,
      camera: {
        landscape: { from: { y: -1.5 }, to: { y: 1.5 }, ease: 'linear' },
        portrait: { from: {}, to: {} },
      },
      transition: { type: 'rise', length: 0.8 },
      layers: [
        { id: 'heading', box: { landscape: head, portrait: headPortrait }, enter: fadeIn(0, 0.06) },
        {
          id: 'rule',
          box: { landscape: { x: 50, y: 22, w: 8 }, portrait: { x: 50, y: 17, w: 14 } },
          enter: { preset: 'reveal-start', from: 0.02, to: 0.1, ease: 'out' },
        },
        // Both kinds of beats: paragraphs, then milestones.
        ...storyLayers({ from: 0.05, to: 0.52 }, { from: 0.5, to: 0.9 }, ''),
        // Only paragraphs, or only milestones: one kind owns the whole scene.
        ...storyLayers({ from: 0.05, to: 0.98 }, { from: 0.05, to: 0.9 }, '-solo'),
      ],
    },
    {
      id: 'countdown',
      length: 1.5,
      rest: 0.5,
      camera: {
        landscape: { from: { zoom: 1.1 }, to: { zoom: 1 }, ease: 'gentle' },
        portrait: { from: { zoom: 1.08 }, to: { zoom: 1 }, ease: 'gentle' },
      },
      transition: { type: 'dissolve', length: 0.7 },
      layers: [
        {
          id: 'numeral',
          box: { landscape: { x: 50, y: 50, w: 60 }, portrait: { x: 50, y: 50, w: 110 } },
          drift: { zoom: 0.06 },
        },
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 26, w: 70 }, portrait: { x: 50, y: 26, w: 88 } },
          enter: fadeIn(0.02, 0.2),
        },
        {
          id: 'timer',
          box: { landscape: { x: 50, y: 50, w: 76 }, portrait: { x: 50, y: 50, w: 94 } },
          enter: { preset: 'zoom-out', from: 0.06, to: 0.34, ease: 'out', amount: 0.2 },
        },
        {
          id: 'date',
          box: { landscape: { x: 50, y: 70, w: 70 }, portrait: { x: 50, y: 70, w: 88 } },
          enter: fadeIn(0.22, 0.4),
        },
      ],
    },
    {
      id: 'celebration',
      length: 2.2,
      rest: 0.56,
      camera: {
        landscape: { from: { zoom: 1.03 }, to: { zoom: 1 }, ease: 'linear' },
        portrait: { from: {}, to: {} },
      },
      transition: { type: 'pan', length: 0.9 },
      layers: [
        {
          id: 'heading',
          box: { landscape: head, portrait: headPortrait },
          enter: fadeIn(0.02, 0.14),
        },
        {
          id: 'when',
          box: { landscape: { x: 28, y: 54, w: 36 }, portrait: { x: 50, y: 54, w: 88 } },
          enter: {
            landscape: { preset: 'slide-start', from: 0.04, to: 0.28, ease: 'out' },
            portrait: { preset: 'slide-start', from: 0.02, to: 0.18, ease: 'out' },
          },
          exit: { portrait: leaveUp(0.36, 0.42) },
        },
        {
          id: 'divider',
          box: { x: 50, y: 54, w: 1, h: 52 },
          hide: 'portrait',
          enter: { preset: 'reveal-down', from: 0.1, to: 0.34, ease: 'out' },
        },
        {
          id: 'where',
          box: { landscape: { x: 72, y: 54, w: 36 }, portrait: { x: 50, y: 54, w: 88 } },
          enter: {
            landscape: { preset: 'slide-end', from: 0.1, to: 0.34, ease: 'out' },
            portrait: { preset: 'slide-end', from: 0.42, to: 0.54, ease: 'out' },
          },
        },
      ],
    },
    {
      id: 'schedule',
      length: 0.8,
      perBeat: 1,
      rest: 0.2,
      camera: {
        landscape: { from: { y: 1 }, to: { y: -1 }, ease: 'linear' },
        portrait: { from: {}, to: {} },
      },
      transition: { type: 'zoom', length: 0.8, strength: 1.8 },
      layers: [
        { id: 'heading', box: { landscape: head, portrait: headPortrait }, enter: fadeIn(0, 0.08) },
        {
          id: 'items',
          box: { landscape: { x: 50, y: 56, w: 56 }, portrait: { x: 50, y: 55, w: 88 } },
          beats: { from: 0.04, to: 0.98, overlap: 0.15 },
          enter: rise(0, 0.24, 5),
          exit: leaveUp(0.82, 1),
        },
      ],
    },
    {
      id: 'gallery',
      length: 0.9,
      perBeat: 0.55,
      rest: 0.2,
      camera: {
        landscape: { from: { x: -3, zoom: 1.02 }, to: { x: 3, zoom: 1 }, ease: 'linear' },
        portrait: { from: { y: -2 }, to: { y: 2 }, ease: 'linear' },
      },
      transition: { type: 'rise', length: 0.8 },
      layers: [
        {
          id: 'heading',
          box: { landscape: { x: 50, y: 9, w: 60 }, portrait: { x: 50, y: 7, w: 88 } },
          enter: fadeIn(0, 0.06),
        },
        {
          id: 'photo-a',
          box: {
            landscape: { x: 33, y: 54, w: 34, h: 72 },
            portrait: { x: 50, y: 32, w: 84, h: 38 },
          },
          beats: { from: 0.14, to: 0.86, overlap: 0.18 },
          enter: { preset: 'zoom-in', from: 0, to: 0.3, ease: 'out', amount: 0.3 },
          exit: { preset: 'zoom-out', from: 0.76, to: 1, ease: 'in', amount: 0.25 },
          drift: { landscape: { y: -3 }, portrait: { x: -2 } },
        },
        {
          id: 'photo-b',
          box: {
            landscape: { x: 67, y: 54, w: 34, h: 72 },
            portrait: { x: 50, y: 74, w: 84, h: 38 },
          },
          beats: { from: 0.18, to: 0.88, overlap: 0.18 },
          enter: { preset: 'zoom-in', from: 0, to: 0.3, ease: 'out', amount: 0.3 },
          exit: { preset: 'zoom-out', from: 0.76, to: 1, ease: 'in', amount: 0.25 },
          drift: { landscape: { y: 3 }, portrait: { x: 2 } },
        },
      ],
    },
    {
      id: 'invitation',
      length: 1.6,
      rest: 1,
      camera: {
        landscape: { from: { zoom: 1.06, y: 2 }, to: { zoom: 1 }, ease: 'gentle' },
        portrait: { from: { zoom: 1.05 }, to: { zoom: 1 }, ease: 'gentle' },
      },
      layers: [
        { id: 'frame', box: { x: 50, y: 50, w: 94, h: 90 }, enter: fadeIn(0.3, 0.6) },
        {
          id: 'reply',
          box: { landscape: { x: 50, y: 40, w: 60 }, portrait: { x: 50, y: 38, w: 88 } },
          enter: rise(0.04, 0.3),
        },
        {
          id: 'closing',
          box: { landscape: { x: 50, y: 77, w: 60 }, portrait: { x: 50, y: 78, w: 88 } },
          enter: rise(0.24, 0.5),
        },
      ],
    },
  ],
});
