import { byComposition, CLIP_PRESETS, planeCamera, planeDepth, presetHiddenState } from './camera';
import { easingCss } from './easing';
import type {
  Box,
  CameraState,
  Drift,
  Motion,
  MotionPreset,
  Plane,
  SceneLayer,
  ScrollWorldDefinition,
  SceneTransition,
} from './schema';
import { beatWindow, type Timeline, type TimelineScene } from './timeline';
import { motionFor } from './schema';

/**
 * Compiles timeline and choreography into per-element CSS custom properties. The engine
 * stylesheet (`SCROLL_WORLD_CSS`) turns them into scroll-driven animations, so the browser
 * plays the motion on the compositor with no per-frame JavaScript. Every value emitted here is
 * a number produced from validated definition data: nothing customer-supplied reaches CSS.
 *
 * Ranges are percentages of the world's `contain` view-timeline range (= global progress).
 */

export type CssVars = Readonly<Record<`--${string}`, string>>;

/** Three decimals: finer than a pixel everywhere, and every page carries hundreds of these. */
const num = (value: number): string => {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? '0' : String(rounded);
};

const pct = (screens: number, timeline: Timeline): string =>
  `${num(timeline.total === 0 ? 0 : (screens / timeline.total) * 100)}%`;

/** Scene-local time → global percent. */
const at = (scene: TimelineScene, timeline: Timeline, u: number): string =>
  pct(scene.start + Math.min(1, Math.max(0, u)) * scene.length, timeline);

export const worldVars = (timeline: Timeline): CssVars => ({
  '--sw-screens': num(timeline.screens),
});

/**
 * Scene root: its active window and the "flow displacement" that keeps off-window scenes where
 * they would be in normal document flow. Before its window a scene sits exactly as far below
 * the stage as there is scroll left to reach it, and after its window it moves up with the
 * page. Native lazy loading, painting (off-screen scenes are culled) and focus scrolling
 * therefore behave as on an ordinary page.
 */
export const sceneVars = (scene: TimelineScene, timeline: Timeline): CssVars => ({
  '--sw-s': pct(scene.start, timeline),
  '--sw-e': pct(scene.end, timeline),
  '--sw-pre': num(scene.start),
  '--sw-post': num(timeline.total - scene.end),
});

export interface TransitionStyle {
  readonly type: SceneTransition['type'];
  readonly vars: CssVars;
}

/** Hand-over choreography on the incoming (`in`) or outgoing (`out`) side of a scene. */
export const transitionStyle = (
  scene: TimelineScene,
  timeline: Timeline,
  side: 'in' | 'out',
): TransitionStyle | undefined => {
  const transition = side === 'in' ? scene.transitionIn : scene.transitionOut;
  if (!transition) return undefined;
  const window =
    side === 'in'
      ? [scene.start, scene.start + transition.overlap]
      : [scene.end - transition.overlap, scene.end];
  const zoom = transition.type === 'zoom' ? (transition.strength ?? 2.2) : 1;
  const travel =
    transition.type === 'pan' || transition.type === 'rise' ? (transition.strength ?? 1) * 100 : 0;
  return {
    type: transition.type,
    vars: {
      '--sw-t-a': pct(window[0] ?? 0, timeline),
      '--sw-t-b': pct(window[1] ?? 0, timeline),
      '--sw-t-zoom': num(zoom),
      // The incoming scene starts further away and settles as the outgoing one blows past.
      '--sw-t-zoom-in': num(1 / (1 + (zoom - 1) * 0.35)),
      '--sw-t-travel': num(travel),
      '--sw-t-ox': num(transition.origin?.x ?? 50),
      '--sw-t-oy': num(transition.origin?.y ?? 50),
    },
  };
};

const cameraVars = (
  prefix: string,
  from: CameraState,
  to: CameraState,
): Record<`--${string}`, string> => ({
  [`--sw-${prefix}x0`]: num(from.x),
  [`--sw-${prefix}y0`]: num(from.y),
  [`--sw-${prefix}z0`]: num(from.zoom),
  [`--sw-${prefix}r0`]: num(from.rotate),
  [`--sw-${prefix}x1`]: num(to.x),
  [`--sw-${prefix}y1`]: num(to.y),
  [`--sw-${prefix}z1`]: num(to.zoom),
  [`--sw-${prefix}r1`]: num(to.rotate),
});

/** Camera move for one depth plane, in both compositions (`l`andscape and `p`ortrait). */
export const planeVars = (
  scene: TimelineScene,
  plane: Plane,
  definition: ScrollWorldDefinition,
): CssVars => {
  const depth = planeDepth(definition.settings, plane);
  const camera = byComposition(scene.definition.camera);
  return {
    ...cameraVars(
      'c',
      planeCamera(camera.landscape.from, depth),
      planeCamera(camera.landscape.to, depth),
    ),
    ...cameraVars(
      'pc',
      planeCamera(camera.portrait.from, depth),
      planeCamera(camera.portrait.to, depth),
    ),
    '--sw-ce': easingCss(camera.landscape.ease),
    '--sw-pce': easingCss(camera.portrait.ease),
  };
};

/**
 * Portrait compositions are drawn on a 390×844 phone stage. A phone browser with its toolbars
 * showing leaves a shorter stage (about 390×660 in Safari on an iPhone 14) where positions,
 * which are percentages of the height, draw closer together while width-sized prints keep
 * their size, so they run into the text around them. Boxes marked `fitHeight` are therefore
 * also capped by the stage height: never larger than on the reference stage.
 */
export const PORTRAIT_REFERENCE_ASPECT = 390 / 844;

const boxVars = (prefix: 'l' | 'p', box: Box): Record<`--${string}`, string> => ({
  ...(prefix === 'p' && box.fitHeight && box.aspect !== undefined
    ? { '--sw-pk': num(PORTRAIT_REFERENCE_ASPECT) }
    : {}),
  [`--sw-${prefix}x`]: num(box.x),
  [`--sw-${prefix}y`]: num(box.y),
  [`--sw-${prefix}w`]: num(box.w),
  // Height, aspect and rotation are left out at their defaults (auto, auto, 0), which the
  // stylesheet sets on every layer (css.ts LAYER_DEFAULTS); most layers use them.
  ...(box.h === undefined ? {} : { [`--sw-${prefix}h`]: `${num(box.h)}%` }),
  ...(box.aspect === undefined ? {} : { [`--sw-${prefix}a`]: num(box.aspect) }),
  ...(box.rotate === 0 ? {} : { [`--sw-${prefix}r`]: num(box.rotate) }),
});

const staticAspect = (box: Box): string => {
  if (box.aspect !== undefined) return num(box.aspect);
  if (box.h !== undefined) return num((box.w * 16) / (box.h * 10));
  return 'auto';
};

const CLIP_HIDDEN: Readonly<Record<string, string>> = {
  'reveal-up': 'inset(100% 0 0 0)',
  'reveal-down': 'inset(0 0 100% 0)',
  // Logical: grows from the inline-start edge, mirrored by --sw-dir.
  'reveal-start': 'inset(0 calc((1 + var(--sw-dir)) * 50%) 0 calc((1 - var(--sw-dir)) * 50%))',
  'reveal-end': 'inset(0 calc((1 - var(--sw-dir)) * 50%) 0 calc((1 + var(--sw-dir)) * 50%))',
  iris: 'circle(0% at 50% 50%)',
};

const clipShown = (preset: MotionPreset) =>
  preset === 'iris' ? 'circle(75% at 50% 50%)' : 'inset(0 0 0 0)';

export type MotionKind = 'move' | 'clip';

type Vars = Record<`--${string}`, string>;

/** Parameters of one motion, as values for the engine's keyframes. */
const motionValues = (
  motion: Motion,
  window: { from: number; to: number },
  scene: TimelineScene,
  timeline: Timeline,
): { kind: MotionKind; values: Record<string, string> } => {
  const local = (t: number) => window.from + (window.to - window.from) * t;
  const base = {
    a: at(scene, timeline, local(motion.from)),
    b: at(scene, timeline, local(motion.to)),
    ease: easingCss(motion.ease),
  };
  if (CLIP_PRESETS.has(motion.preset)) {
    return {
      kind: 'clip',
      values: {
        ...base,
        clip: CLIP_HIDDEN[motion.preset] ?? 'none',
        shown: clipShown(motion.preset),
      },
    };
  }
  const hidden = presetHiddenState(motion.preset, motion.amount);
  return {
    kind: 'move',
    values: {
      ...base,
      o: num(hidden.opacity),
      x: num(hidden.x),
      y: num(hidden.y),
      s: num(hidden.scale),
    },
  };
};

/** A motion that does nothing (for a composition in which the layer stays at rest). */
const restValues = (kind: MotionKind): Record<string, string> =>
  kind === 'clip'
    ? { a: '0%', b: '0%', ease: 'linear', clip: 'none', shown: 'none' }
    : { a: '0%', b: '0%', ease: 'linear', o: '1', x: '0', y: '0', s: '1' };

/**
 * Enter/exit variables. Landscape values use `--sw-in-*` / `--sw-out-*`; a responsive motion
 * also emits portrait values (`--sw-pin-*` / `--sw-pout-*`), which the stylesheet prefers in
 * the portrait composition.
 */
const motionVars = (
  prefix: 'in' | 'out',
  value: SceneLayer['enter'],
  window: { from: number; to: number },
  scene: TimelineScene,
  timeline: Timeline,
): { kind: MotionKind; vars: Vars } | undefined => {
  const landscape = motionFor(value, 'landscape');
  const portrait = motionFor(value, 'portrait');
  const first = landscape ?? portrait;
  if (!value || !first) return undefined;
  const kind: MotionKind = CLIP_PRESETS.has(first.preset) ? 'clip' : 'move';
  const emit = (name: string, values: Record<string, string>): Vars =>
    Object.fromEntries(Object.entries(values).map(([key, v]) => [`--sw-${name}-${key}`, v]));
  const vars: Vars = emit(
    prefix,
    landscape ? motionValues(landscape, window, scene, timeline).values : restValues(kind),
  );
  if (!('preset' in value)) {
    Object.assign(
      vars,
      emit(
        `p${prefix}`,
        portrait ? motionValues(portrait, window, scene, timeline).values : restValues(kind),
      ),
    );
  }
  return { kind, vars };
};

const driftVars = (
  drift: { landscape: Drift; portrait: Drift },
  window: { from: number; to: number },
  scene: TimelineScene,
  timeline: Timeline,
): Record<`--${string}`, string> => {
  const local = (t: number) => window.from + (window.to - window.from) * t;
  const d = drift.landscape;
  const p = drift.portrait;
  // Offsets are left out at 0, and the ease when linear (the stylesheet's defaults, see boxVars).
  const offsets = {
    lx: d.x,
    ly: d.y,
    lz: d.zoom,
    lr: d.rotate,
    px: p.x,
    py: p.y,
    pz: p.zoom,
    pr: p.rotate,
  };
  const ease = easingCss(d.ease);
  return {
    '--sw-dr-a': at(scene, timeline, local(d.from)),
    '--sw-dr-b': at(scene, timeline, local(d.to)),
    ...(ease === 'linear' ? {} : { '--sw-dr-ease': ease }),
    ...Object.fromEntries(
      Object.entries(offsets)
        .filter(([, value]) => value !== 0)
        .map(([key, value]) => [`--sw-dr-${key}`, num(value / 2)]),
    ),
  };
};

export interface LayerStyle {
  readonly vars: CssVars;
  readonly enter?: MotionKind;
  readonly exit?: MotionKind;
  readonly drift: boolean;
  readonly hide?: 'landscape' | 'portrait';
  /** The scene-local window this instance occupies (the whole scene unless it is a beat). */
  readonly window: { readonly from: number; readonly to: number };
}

/**
 * Position and motion of one layer instance. For beat layers, `beat` selects the slice of the
 * beats window; the layer's enter/exit/drift windows are then relative to that slice.
 */
export const layerStyle = (
  layer: SceneLayer,
  scene: TimelineScene,
  timeline: Timeline,
  beat?: { readonly index: number; readonly count: number },
): LayerStyle => {
  const window =
    layer.beats && beat ? beatWindow(layer.beats, beat.index, beat.count) : { from: 0, to: 1 };
  const box = byComposition(layer.box);
  const vars: Record<`--${string}`, string> = {
    ...boxVars('l', box.landscape),
    ...boxVars('p', box.portrait),
    // Static progression: the landscape proportions on a 16:10 reference stage.
    '--sw-sa': staticAspect(box.landscape),
  };
  const enter = motionVars('in', layer.enter, window, scene, timeline);
  const exit = motionVars('out', layer.exit, window, scene, timeline);
  if (enter) Object.assign(vars, enter.vars);
  if (exit) Object.assign(vars, exit.vars);
  if (layer.drift) {
    const drift = byComposition(layer.drift);
    Object.assign(
      vars,
      driftVars({ landscape: drift.landscape, portrait: drift.portrait }, window, scene, timeline),
    );
  }
  return {
    vars,
    ...(enter ? { enter: enter.kind } : {}),
    ...(exit ? { exit: exit.kind } : {}),
    drift: layer.drift !== undefined,
    ...(layer.hide ? { hide: layer.hide } : {}),
    window,
  };
};
