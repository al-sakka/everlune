import { describe, expect, it } from 'vitest';
import {
  beatLayer,
  beatWindow,
  byComposition,
  cameraAt,
  ease,
  globalProgress,
  interpolateCamera,
  isVisibleAt,
  layerStateAt,
  layerStyle,
  localTime,
  planeCamera,
  planeVars,
  presetHiddenState,
  progressAt,
  projectPoint,
  resolveTimeline,
  restProgress,
  sceneVars,
  scenesAt,
  SCROLL_WORLD_CSS,
  scrollTopFor,
  scrollWorldDefinitionSchema,
  sceneRestTime,
  layerRestTime,
  type TimelineScene,
  TimelineError,
  transitionStyle,
  worldVars,
  type ScrollWorldDefinitionInput,
} from '../src/index';

const definitionInput: ScrollWorldDefinitionInput = {
  id: 'test-world',
  version: '1.0.0',
  scenes: [
    {
      id: 'opening',
      length: 2,
      camera: { from: { zoom: 1 }, to: { zoom: 1.2, y: -5 } },
      layers: [
        { id: 'title', box: { x: 50, y: 50, w: 80 } },
        {
          id: 'photo',
          box: {
            landscape: { x: 70, y: 50, w: 30, h: 60 },
            portrait: { x: 50, y: 35, w: 80, aspect: 0.8, fitHeight: true },
          },
          exit: { preset: 'fade', from: 0.6, to: 0.9 },
          drift: { zoom: 0.1 },
        },
      ],
      transition: { type: 'dissolve', length: 0.5 },
    },
    {
      id: 'story',
      length: 1,
      perBeat: 0.75,
      layers: [
        {
          id: 'paragraph',
          box: { x: 50, y: 50, w: 60 },
          beats: { from: 0.1, to: 0.9, overlap: 0.25 },
          enter: { preset: 'rise', from: 0, to: 0.3 },
          exit: { preset: 'fade', from: 0.7, to: 1 },
        },
        {
          id: 'reveal',
          box: { x: 50, y: 50, w: 40, h: 40 },
          enter: { preset: 'reveal-start', from: 0.2, to: 0.5 },
        },
      ],
      transition: { type: 'zoom', length: 0.6, origin: { x: 30, y: 40 }, strength: 3 },
    },
    {
      id: 'finale',
      length: 1.5,
      rest: 1,
      layers: [{ id: 'cta', box: { x: 50, y: 80, w: 30 } }],
      transition: { type: 'pan', length: 1 },
    },
  ],
};

const definition = scrollWorldDefinitionSchema.parse(definitionInput);

describe('scroll-world definitions', () => {
  it('applies defaults', () => {
    expect(definition.settings.depth).toEqual({ back: 0.45, mid: 1, front: 1.6, screen: 0 });
    const opening = definition.scenes[0];
    expect(opening?.rest).toBe(0.5);
    expect(opening?.perBeat).toBe(0);
    expect(byComposition(opening!.camera).landscape.from).toEqual({
      x: 0,
      y: 0,
      zoom: 1,
      rotate: 0,
    });
    expect(byComposition(opening!.camera).landscape.ease).toBe('cinematic');
  });

  const invalid = (patch: (d: ScrollWorldDefinitionInput) => unknown) => {
    const copy = structuredClone(definitionInput);
    const changed = patch(copy) ?? copy;
    return scrollWorldDefinitionSchema.safeParse(changed);
  };

  it('rejects duplicate scene and layer ids', () => {
    expect(
      invalid((d) => void d.scenes.push({ ...d.scenes[0]!, transition: undefined })).success,
    ).toBe(false);
    expect(
      invalid((d) => void d.scenes[0]!.layers!.push({ id: 'title', box: { x: 1, y: 1, w: 10 } }))
        .success,
    ).toBe(false);
  });

  it('rejects malformed windows, boxes and transitions', () => {
    expect(
      invalid((d) => {
        d.scenes[0]!.layers![0]!.enter = { preset: 'fade', from: 0.5, to: 0.2 };
      }).success,
    ).toBe(false);
    expect(
      invalid((d) => {
        d.scenes[0]!.layers![0]!.box = { x: 50, y: 50, w: 40, h: 40, aspect: 1 };
      }).success,
    ).toBe(false);
    expect(
      invalid((d) => {
        d.scenes[0]!.layers![0]!.box = { x: 50, y: 50, w: 40, fitHeight: true };
      }).success,
    ).toBe(false);
    expect(
      invalid((d) => {
        d.scenes[2]!.transition = { type: 'dissolve', length: 3 };
      }).success,
    ).toBe(false);
    expect(
      invalid((d) => {
        d.scenes[0]!.layers![1]!.exit = { preset: 'fade', from: 0.1, to: 0.2 };
        d.scenes[0]!.layers![1]!.enter = { preset: 'fade', from: 0.1, to: 0.5 };
      }).success,
    ).toBe(false);
  });

  it('only accepts numbers and enums: no CSS, markup or unknown keys', () => {
    expect(
      invalid((d) => {
        (d.scenes[0]!.layers![0]!.box as Record<string, unknown>)['x'] = '10px; background:url(x)';
      }).success,
    ).toBe(false);
    expect(
      invalid((d) => {
        (d.scenes[0] as Record<string, unknown>)['style'] = 'color:red';
      }).success,
    ).toBe(false);
    expect(
      invalid((d) => {
        d.scenes[0]!.layers![0]!.box = { x: Number.POSITIVE_INFINITY, y: 0, w: 10 };
      }).success,
    ).toBe(false);
    expect(invalid((d) => void (d.scenes[0]!.id = 'Not A Slug')).success).toBe(false);
  });
});

describe('easing', () => {
  it('maps endpoints and is monotonic', () => {
    for (const name of ['linear', 'cinematic', 'gentle', 'out', 'in', 'linger'] as const) {
      expect(ease(name, 0)).toBe(0);
      expect(ease(name, 1)).toBe(1);
      let previous = 0;
      for (let x = 0.05; x <= 1; x += 0.05) {
        const y = ease(name, x);
        expect(y).toBeGreaterThanOrEqual(previous - 1e-9);
        previous = y;
      }
    }
  });

  it('matches the curve shapes', () => {
    expect(ease('linear', 0.3)).toBeCloseTo(0.3, 6);
    expect(ease('cinematic', 0.5)).toBeCloseTo(0.5, 4);
    expect(ease('cinematic', 0.2)).toBeLessThan(0.2);
    expect(ease('gentle', 0.2)).toBeGreaterThan(0.2);
    // Linger: steep at the edges, flat in the middle.
    expect(ease('linger', 0.55) - ease('linger', 0.45)).toBeLessThan(0.1 * 0.6);
  });
});

describe('timeline', () => {
  const timeline = resolveTimeline(definition, [
    { scene: 'opening' },
    { scene: 'story', beats: 2 },
    { scene: 'finale' },
  ]);

  it('lays scenes end to end, overlapping by their transitions', () => {
    const [opening, story, finale] = timeline.scenes;
    expect(opening).toMatchObject({ start: 0, end: 2, length: 2 });
    expect(story).toMatchObject({ start: 1.5, length: 2.5, end: 4 });
    expect(finale).toMatchObject({ start: 3.4, end: 4.9 });
    expect(timeline.total).toBeCloseTo(4.9);
    expect(timeline.screens).toBeCloseTo(5.9);
  });

  it('ends as soon as the last scene is composed', () => {
    const [, story] = resolveTimeline(definition, [
      { scene: 'opening' },
      { scene: 'story', beats: 2 },
    ]).scenes;
    // The last of two paragraphs owns 0.443–0.9 and has arrived after 30% of that.
    const { from, to } = beatWindow({ from: 0.1, to: 0.9, overlap: 0.25 }, 1, 2);
    const arrived = from + (to - from) * 0.3;
    expect(story?.end).toBeCloseTo(1.5 + arrived * 2.5);
    // A scene of its own keeps its whole length.
    expect(resolveTimeline(definition, [{ scene: 'opening' }]).total).toBe(2);
  });

  it('pairs hand-overs and drops the last scene’s outgoing transition', () => {
    const [opening, story, finale] = timeline.scenes;
    expect(opening?.transitionIn).toBeUndefined();
    expect(opening?.transitionOut).toMatchObject({ type: 'dissolve', overlap: 0.5 });
    expect(story?.transitionIn).toBe(opening?.transitionOut);
    expect(story?.transitionOut?.type).toBe('zoom');
    expect(finale?.transitionIn?.type).toBe('zoom');
    expect(finale?.transitionOut).toBeUndefined();
  });

  it('caps overlaps so every scene keeps time of its own', () => {
    const short = resolveTimeline(definition, [{ scene: 'story' }, { scene: 'finale' }]);
    // story (1 screen) → finale: requested 0.6, capped at 0.75 × min(1, 1.5) = 0.75 → 0.6 stays.
    expect(short.scenes[0]?.transitionOut?.overlap).toBeCloseTo(0.6);
    const tight = resolveTimeline(
      scrollWorldDefinitionSchema.parse({
        ...definitionInput,
        scenes: [
          { id: 'a', length: 0.6, transition: { type: 'dissolve', length: 0.6 } },
          { id: 'b', length: 0.6 },
        ],
      }),
      [{ scene: 'a' }, { scene: 'b' }],
    );
    expect(tight.scenes[0]?.transitionOut?.overlap).toBeCloseTo(0.45);
  });

  it('skips absent scenes without leaving gaps', () => {
    const partial = resolveTimeline(definition, [{ scene: 'opening' }, { scene: 'finale' }]);
    expect(partial.scenes[1]).toMatchObject({ id: 'finale', start: 1.5 });
    expect(partial.scenes[1]?.transitionIn?.type).toBe('dissolve');
  });

  it('rejects unknown, duplicate or missing scenes', () => {
    expect(() => resolveTimeline(definition, [{ scene: 'nope' }])).toThrow(TimelineError);
    expect(() => resolveTimeline(definition, [{ scene: 'opening' }, { scene: 'opening' }])).toThrow(
      /more than once/,
    );
    expect(() => resolveTimeline(definition, [])).toThrow(TimelineError);
  });

  it('normalises scroll position to progress like the contain range', () => {
    expect(progressAt(0, 100, 5000, 1000)).toBe(0);
    expect(progressAt(100, 100, 5000, 1000)).toBe(0);
    expect(progressAt(2100, 100, 5000, 1000)).toBeCloseTo(0.5);
    expect(progressAt(9000, 100, 5000, 1000)).toBe(1);
    expect(progressAt(500, 0, 800, 1000)).toBe(0);
    expect(scrollTopFor(0.5, 100, 5000, 1000)).toBe(2100);
    expect(progressAt(scrollTopFor(0.37, 50, 7000, 900), 50, 7000, 900)).toBeCloseTo(0.37);
  });

  it('converts between scene-local time and global progress', () => {
    const story = timeline.scenes[1]!;
    expect(localTime(story, timeline, globalProgress(story, timeline, 0.4))).toBeCloseTo(0.4);
    expect(localTime(story, timeline, 0)).toBe(0);
    expect(localTime(story, timeline, 1)).toBe(1);
    expect(restProgress(story, timeline)).toBeCloseTo((1.5 + 0.5 * 2.5) / 4.9);
  });

  it('has two scenes on stage during a hand-over and one otherwise', () => {
    expect(scenesAt(timeline, 0.1).map((s) => s.id)).toEqual(['opening']);
    expect(scenesAt(timeline, 1.75 / 4.9).map((s) => s.id)).toEqual(['opening', 'story']);
    expect(scenesAt(timeline, 1).map((s) => s.id)).toEqual(['finale']);
  });

  it('slices beat windows that tile the whole window with overlaps', () => {
    const window = { from: 0.1, to: 0.9, overlap: 0.25 };
    expect(beatWindow(window, 0, 1)).toEqual({ from: 0.1, to: 0.9 });
    const slices = [0, 1, 2].map((i) => beatWindow(window, i, 3));
    expect(slices[0]?.from).toBeCloseTo(0.1);
    expect(slices[2]?.to).toBeCloseTo(0.9);
    const width = (slices[0]?.to ?? 0) - (slices[0]?.from ?? 0);
    expect((slices[0]?.to ?? 0) - (slices[1]?.from ?? 0)).toBeCloseTo(width * 0.25);
    expect(beatWindow(window, 9, 3)).toEqual(slices[2]);
  });
});

describe('the last beats of the world', () => {
  const beats = (from: number, to: number) => ({ from, to, overlap: 0.2 });
  const exit = { preset: 'fade', from: 0.8, to: 1 };
  const layer = (id: string, from: number, to: number) => ({
    id,
    box: { x: 50, y: 50, w: 50 },
    beats: beats(from, to),
    exit,
  });
  const world = scrollWorldDefinitionSchema.parse({
    ...definitionInput,
    scenes: [
      {
        id: 'moments',
        length: 1,
        perBeat: 1,
        transition: { type: 'dissolve', length: 0.5 },
        layers: [layer('text', 0, 0.4), layer('left', 0.3, 0.78), layer('right', 0.32, 0.8)],
      },
      { id: 'end', length: 1, layers: [{ id: 'bye', box: { x: 50, y: 50, w: 50 } }] },
    ],
  });
  const leaves = (id: string, index: number, last: boolean) => {
    const timeline = resolveTimeline(world, [
      { scene: 'moments', beats: 2 },
      ...(last ? [] : [{ scene: 'end' }]),
    ]);
    const scene = timeline.scenes[0]!;
    const defined = scene.definition.layers.find((candidate) => candidate.id === id)!;
    return beatLayer(defined, scene, timeline, { index, count: 2 }).exit !== undefined;
  };

  it('stay when nothing follows them, so the page does not end empty', () => {
    expect(leaves('left', 1, true)).toBe(false);
    expect(leaves('right', 1, true)).toBe(false);
  });

  it('leave for the next beat, for later beats and for the next scene', () => {
    expect(leaves('left', 0, true)).toBe(true);
    expect(leaves('text', 1, true)).toBe(true);
    expect(leaves('right', 1, false)).toBe(true);
  });
});

describe('rest points', () => {
  const timeline = resolveTimeline(definition, [
    { scene: 'opening' },
    { scene: 'story', beats: 3 },
    { scene: 'finale' },
  ]);
  const [opening, story, finale] = timeline.scenes as [TimelineScene, TimelineScene, TimelineScene];

  it('moves a scene rest out of its hand-overs', () => {
    // Opening: rest 0.5 is clear of the 0.5-screen dissolve at the end of 2 screens.
    expect(sceneRestTime(opening)).toBe(0.5);
    // Finale: the story's 0.6-screen zoom hands over during its first 0.4; an early rest is
    // pushed after it.
    const early = { ...finale, definition: { ...finale.definition, rest: 0.1 } };
    expect(sceneRestTime(finale)).toBe(1);
    expect(sceneRestTime(early)).toBeCloseTo(0.4);
    expect(restProgress(finale, timeline)).toBe(1);
  });

  it('finds when each layer instance is fully on stage, per composition and beat', () => {
    const paragraph = story.definition.layers[0]!;
    for (let beat = 0; beat < 3; beat++) {
      const window = beatWindow(paragraph.beats!, beat, 3);
      const t = layerRestTime(paragraph, story, 'landscape', window);
      expect(isVisibleAt(paragraph, (t - window.from) / (window.to - window.from))).toBe(true);
      expect(t).toBeGreaterThanOrEqual(window.from);
      expect(t).toBeLessThanOrEqual(window.to);
    }
    const responsive = {
      enter: { portrait: { preset: 'fade' as const, from: 0.7, to: 0.8, ease: 'linear' as const } },
    };
    expect(layerRestTime(responsive, opening, 'landscape')).toBe(0.5);
    expect(layerRestTime(responsive, opening, 'portrait')).toBeCloseTo(0.8);
  });
});

describe('camera', () => {
  it('interpolates and eases between states', () => {
    const from = { x: 0, y: 0, zoom: 1, rotate: 0 };
    const to = { x: 10, y: -20, zoom: 2, rotate: 4 };
    expect(interpolateCamera(from, to, 0.5)).toEqual({ x: 5, y: -10, zoom: 1.5, rotate: 2 });
    const move = { from, to, ease: 'cinematic' as const };
    expect(cameraAt(move, 0)).toEqual(from);
    expect(cameraAt(move, 1)).toEqual(to);
    expect(cameraAt(move, 0.25).x).toBeLessThan(2.5);
  });

  it('scales camera motion by plane depth', () => {
    const camera = { x: 10, y: 4, zoom: 1.5, rotate: 6 };
    expect(planeCamera(camera, 1)).toEqual(camera);
    expect(planeCamera(camera, 0)).toEqual({ x: 0, y: 0, zoom: 1, rotate: 0 });
    expect(planeCamera(camera, 2)).toEqual({ x: 20, y: 8, zoom: 2, rotate: 6 });
    expect(planeCamera(camera, 0.5).zoom).toBeCloseTo(1.25);
  });

  it('projects stage points through the camera', () => {
    expect(projectPoint({ x: 0, y: 0, zoom: 1, rotate: 0 }, { x: 20, y: 70 })).toEqual({
      x: 20,
      y: 70,
    });
    // Camera centred on (60, 50) at 2× zoom: that point lands at the centre.
    expect(projectPoint({ x: 10, y: 0, zoom: 2, rotate: 0 }, { x: 60, y: 50 })).toEqual({
      x: 50,
      y: 50,
    });
  });
});

describe('layer motion', () => {
  const layer = scrollWorldDefinitionSchema.parse(definitionInput).scenes[1]!.layers[0]!;

  it('is hidden before entering, at rest in between and hidden after leaving', () => {
    expect(layerStateAt(layer, 0).opacity).toBe(0);
    expect(layerStateAt(layer, 0).y).toBe(6);
    expect(layerStateAt(layer, 0.5)).toEqual({ opacity: 1, x: 0, y: 0, scale: 1, clip: 0 });
    expect(layerStateAt(layer, 1).opacity).toBe(0);
    expect(isVisibleAt(layer, 0)).toBe(false);
    expect(isVisibleAt(layer, 0.5)).toBe(true);
  });

  it('describes presets as directional hidden states', () => {
    expect(presetHiddenState('slide-start').x).toBeLessThan(0);
    expect(presetHiddenState('slide-end').x).toBeGreaterThan(0);
    expect(presetHiddenState('drop').y).toBeLessThan(0);
    expect(presetHiddenState('zoom-in').scale).toBeLessThan(1);
    expect(presetHiddenState('zoom-out', 0.5).scale).toBe(1.5);
    expect(presetHiddenState('reveal-up')).toMatchObject({ opacity: 1, clip: 1 });
  });
});

describe('compiled animation parameters', () => {
  const timeline = resolveTimeline(definition, [
    { scene: 'opening' },
    { scene: 'story', beats: 2 },
    { scene: 'finale' },
  ]);
  const [opening, story, finale] = timeline.scenes as [
    (typeof timeline.scenes)[number],
    (typeof timeline.scenes)[number],
    (typeof timeline.scenes)[number],
  ];

  it('emits world height and scene windows as progress percentages', () => {
    expect(worldVars(timeline)).toEqual({ '--sw-screens': '5.9' });
    expect(sceneVars(story, timeline)).toEqual({
      '--sw-s': '30.612%',
      '--sw-e': '81.633%',
      '--sw-pre': '1.5',
      '--sw-post': '0.9',
    });
    expect(sceneVars(opening, timeline)['--sw-pre']).toBe('0');
    expect(sceneVars(finale, timeline)['--sw-post']).toBe('0');
  });

  it('places hand-over windows on both sides of the overlap', () => {
    const out = transitionStyle(opening, timeline, 'out');
    const incoming = transitionStyle(story, timeline, 'in');
    expect(out?.type).toBe('dissolve');
    expect(out?.vars['--sw-t-a']).toBe(incoming?.vars['--sw-t-a']);
    expect(out?.vars['--sw-t-b']).toBe(incoming?.vars['--sw-t-b']);
    expect(transitionStyle(opening, timeline, 'in')).toBeUndefined();
    const zoom = transitionStyle(story, timeline, 'out');
    expect(zoom?.vars).toMatchObject({ '--sw-t-zoom': '3', '--sw-t-ox': '30', '--sw-t-oy': '40' });
    expect(Number(zoom?.vars['--sw-t-zoom-in'])).toBeLessThan(1);
  });

  it('applies plane depth to both compositions', () => {
    const mid = planeVars(opening, 'mid', definition);
    expect(mid).toMatchObject({ '--sw-cz1': '1.2', '--sw-cy1': '-5', '--sw-pcz1': '1.2' });
    const back = planeVars(opening, 'back', definition);
    expect(back['--sw-cz1']).toBe('1.09');
    expect(planeVars(opening, 'screen', definition)['--sw-cz1']).toBe('1');
    expect(mid['--sw-ce']).toMatch(/^cubic-bezier\(/);
  });

  it('emits responsive boxes, motion kinds and windows', () => {
    const photo = layerStyle(opening.definition.layers[1]!, opening, timeline);
    expect(photo.vars).toMatchObject({
      '--sw-lh': '60%',
      '--sw-pa': '0.8',
      // A print marked fitHeight is also capped by the stage height in portrait.
      '--sw-pk': '0.462',
    });
    // Defaults (auto height and aspect, no rotation) come from the stylesheet, not the layer.
    for (const name of ['--sw-la', '--sw-ph', '--sw-lr', '--sw-pr']) {
      expect(photo.vars[name as `--${string}`]).toBeUndefined();
      expect(SCROLL_WORLD_CSS).toContain(`${name}:${name.endsWith('r') ? '0' : 'auto'}`);
    }
    // Only there: not in landscape, nor for boxes without it.
    expect(photo.vars['--sw-lk']).toBeUndefined();
    const title = layerStyle(opening.definition.layers[0]!, opening, timeline);
    expect(title.vars['--sw-pk']).toBeUndefined();
    expect(photo.exit).toBe('move');
    expect(photo.drift).toBe(true);
    expect(photo.vars['--sw-dr-lz']).toBe('0.05');
    const reveal = layerStyle(story.definition.layers[1]!, story, timeline);
    expect(reveal.enter).toBe('clip');
    expect(reveal.vars['--sw-in-clip']).toContain('var(--sw-dir)');
  });

  it('maps beat instances into consecutive slices of the scene', () => {
    const layer = story.definition.layers[0]!;
    const first = layerStyle(layer, story, timeline, { index: 0, count: 2 });
    const second = layerStyle(layer, story, timeline, { index: 1, count: 2 });
    expect(first.window.from).toBeCloseTo(0.1);
    expect(second.window.to).toBeCloseTo(0.9);
    expect(parseFloat(second.vars['--sw-in-a'] ?? '')).toBeGreaterThan(
      parseFloat(first.vars['--sw-in-a'] ?? ''),
    );
  });

  it('only ever emits numbers, percentages, easing functions and fixed clip shapes', () => {
    const all = [
      worldVars(timeline),
      ...timeline.scenes.flatMap((scene) => [
        sceneVars(scene, timeline),
        transitionStyle(scene, timeline, 'in')?.vars ?? {},
        transitionStyle(scene, timeline, 'out')?.vars ?? {},
        ...(['back', 'mid', 'front', 'screen'] as const).map((plane) =>
          planeVars(scene, plane, definition),
        ),
        ...scene.definition.layers.map(
          (layer) => layerStyle(layer, scene, timeline, { index: 0, count: 2 }).vars,
        ),
      ]),
    ];
    const safe =
      /^(-?\d+(\.\d+)?%?|auto|linear|cubic-bezier\([\d., ]+\)|inset\([^;{}<>]*\)|circle\([^;{}<>]*\))$/;
    for (const vars of all) {
      for (const value of Object.values(vars)) expect(value).toMatch(safe);
    }
  });
});

describe('engine stylesheet', () => {
  it('runs the cinematic mode only when supported, allowed and tall enough', () => {
    expect(SCROLL_WORLD_CSS).toContain('@supports (animation-timeline: view())');
    expect(SCROLL_WORLD_CSS).toContain('prefers-reduced-motion: no-preference');
    expect(SCROLL_WORLD_CSS).toContain('min-height: 30rem');
    expect(SCROLL_WORLD_CSS).toContain(".sw-world[data-sw-motion='full']");
    expect(SCROLL_WORLD_CSS).not.toMatch(/undefined|NaN/);
    const opens = SCROLL_WORLD_CSS.split('{').length;
    expect(SCROLL_WORLD_CSS.split('}').length).toBe(opens);
  });

  it('compiles per-composition choreography, keeping the other composition at rest', () => {
    const timeline = resolveTimeline(definition, [{ scene: 'opening' }]);
    const style = layerStyle(
      {
        id: 'r',
        box: { x: 1, y: 1, w: 1, rotate: 0, fitHeight: false },
        enter: { portrait: { preset: 'rise', from: 0.5, to: 1, ease: 'gentle' } },
      },
      timeline.scenes[0]!,
      timeline,
    );
    expect(style.enter).toBe('move');
    expect(style.vars['--sw-in-o']).toBe('1');
    expect(style.vars['--sw-in-a']).toBe('0%');
    expect(style.vars['--sw-pin-o']).toBe('0');
    expect(style.vars['--sw-pin-y']).toBe('6');
    const layer = {
      enter: { portrait: { preset: 'fade' as const, from: 0.5, to: 1, ease: 'linear' as const } },
    };
    expect(isVisibleAt(layer, 0, 'landscape')).toBe(true);
    expect(isVisibleAt(layer, 0, 'portrait')).toBe(false);
  });

  it('rejects mixing clip reveals and movement across compositions', () => {
    const result = scrollWorldDefinitionSchema.safeParse({
      id: 'w',
      version: '1.0.0',
      scenes: [
        {
          id: 's',
          length: 1,
          layers: [
            {
              id: 'l',
              box: { x: 1, y: 1, w: 1 },
              enter: {
                landscape: { preset: 'iris', from: 0, to: 1 },
                portrait: { preset: 'fade', from: 0, to: 1 },
              },
            },
          ],
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it('reads only variables that the compiler emits or the stylesheet itself defines', () => {
    const timeline = resolveTimeline(definition, [
      { scene: 'opening' },
      { scene: 'story', beats: 1 },
      { scene: 'finale' },
    ]);
    const emitted = new Set<string>([
      '--sw-dir',
      ...Object.keys(worldVars(timeline)),
      ...timeline.scenes.flatMap((scene) => [
        ...Object.keys(sceneVars(scene, timeline)),
        ...Object.keys(transitionStyle(scene, timeline, 'out')?.vars ?? {}),
        ...Object.keys(planeVars(scene, 'mid', definition)),
        ...scene.definition.layers.flatMap((layer) =>
          Object.keys(layerStyle(layer, scene, timeline).vars),
        ),
      ]),
    ]);
    const enterMove = layerStyle(
      {
        id: 'x',
        box: { x: 1, y: 1, w: 1, rotate: 0, fitHeight: false },
        enter: { preset: 'rise', from: 0, to: 0.5, ease: 'gentle' },
        exit: { preset: 'iris', from: 0.6, to: 1, ease: 'gentle' },
      },
      timeline.scenes[0]!,
      timeline,
    );
    for (const name of Object.keys(enterMove.vars)) emitted.add(name);
    // Responsive motions add the portrait overrides (one composition may stay at rest).
    for (const [enter, exit] of [
      [
        { preset: 'rise', from: 0, to: 0.5, ease: 'gentle' },
        { preset: 'fade', from: 0.6, to: 1, ease: 'gentle' },
      ],
      [
        { preset: 'iris', from: 0, to: 0.5, ease: 'gentle' },
        { preset: 'reveal-up', from: 0.6, to: 1, ease: 'gentle' },
      ],
    ] as const) {
      const responsive = layerStyle(
        {
          id: 'r',
          box: { x: 1, y: 1, w: 1, rotate: 0, fitHeight: false },
          enter: { portrait: enter },
          exit: { landscape: exit, portrait: exit },
        },
        timeline.scenes[0]!,
        timeline,
      );
      for (const name of Object.keys(responsive.vars)) emitted.add(name);
    }
    const defined = new Set([...SCROLL_WORLD_CSS.matchAll(/(--sw-[\w-]+):/g)].map((m) => m[1]));
    const read = new Set([...SCROLL_WORLD_CSS.matchAll(/var\((--sw-[\w-]+)/g)].map((m) => m[1]!));
    const unknown = [...read].filter((name) => !emitted.has(name) && !defined.has(name));
    expect(unknown).toEqual([]);
  });
});
