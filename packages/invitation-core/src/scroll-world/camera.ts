import { ease } from './easing';
import type {
  Box,
  CameraMove,
  CameraState,
  Composition,
  Drift,
  Motion,
  MotionPreset,
  ScrollWorldSettings,
  Plane,
  SceneLayer,
} from './schema';
import { motionFor } from './schema';

/**
 * Camera and layer motion model. Everything here is a pure function of scene-local time, so
 * the engine can both emit it as CSS animation parameters and sample it for tests, previews
 * and scroll targets.
 */

export const NEUTRAL_CAMERA: CameraState = { x: 0, y: 0, zoom: 1, rotate: 0 };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const interpolateCamera = (from: CameraState, to: CameraState, t: number): CameraState => ({
  x: lerp(from.x, to.x, t),
  y: lerp(from.y, to.y, t),
  zoom: lerp(from.zoom, to.zoom, t),
  rotate: lerp(from.rotate, to.rotate, t),
});

/** Camera state at scene-local time `u`, with the move's easing applied. */
export const cameraAt = (move: CameraMove, u: number): CameraState =>
  interpolateCamera(move.from, move.to, ease(move.ease, u));

/**
 * What a camera state does to one depth plane. Depth 1 moves with the camera; a background
 * plane (depth < 1) travels and zooms less, a foreground plane (> 1) more — the parallax that
 * makes a flat stack of layers read as space. Depth 0 is pinned to the screen.
 */
export const planeCamera = (camera: CameraState, depth: number): CameraState => ({
  x: camera.x * depth,
  y: camera.y * depth,
  zoom: Math.max(0.05, 1 + (camera.zoom - 1) * depth),
  rotate: camera.rotate * Math.min(depth, 1),
});

export const planeDepth = (settings: ScrollWorldSettings, plane: Plane): number =>
  settings.depth[plane];

/**
 * Where a point of the plane (stage percent, LTR) lands on screen for a camera state: the
 * camera centre moves to `(50 + x, 50 + y)` and the plane scales around the stage centre.
 * Rotation is ignored (it never moves the centre).
 */
export const projectPoint = (
  camera: CameraState,
  point: { x: number; y: number },
): { x: number; y: number } => ({
  x: 50 + (point.x - 50 - camera.x) * camera.zoom,
  y: 50 + (point.y - 50 - camera.y) * camera.zoom,
});

/** A layer's appearance relative to its resting state. */
export interface LayerState {
  readonly opacity: number;
  /** Offset, percent of the stage. */
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** Clip: the share of the layer still hidden (1 = fully clipped, 0 = fully shown). */
  readonly clip: number;
}

export const REST: LayerState = { opacity: 1, x: 0, y: 0, scale: 1, clip: 0 };

/** Default strength per preset (stage percent for movement, scale delta for zooms). */
export const PRESET_AMOUNT: Readonly<Record<MotionPreset, number>> = {
  fade: 0,
  rise: 6,
  drop: 6,
  'slide-start': 8,
  'slide-end': 8,
  'zoom-in': 0.12,
  'zoom-out': 0.15,
  'reveal-up': 0,
  'reveal-down': 0,
  'reveal-start': 0,
  'reveal-end': 0,
  iris: 0,
};

export const CLIP_PRESETS: ReadonlySet<MotionPreset> = new Set([
  'reveal-up',
  'reveal-down',
  'reveal-start',
  'reveal-end',
  'iris',
]);

/**
 * The hidden state a preset starts from (enter) or ends at (exit). Movement is expressed for
 * left-to-right documents; `slide-start` means "from the inline-start side", which the
 * renderer mirrors for right-to-left.
 */
export const presetHiddenState = (preset: MotionPreset, amount?: number): LayerState => {
  const a = amount ?? PRESET_AMOUNT[preset];
  switch (preset) {
    case 'fade':
      return { ...REST, opacity: 0 };
    case 'rise':
      return { ...REST, opacity: 0, y: a };
    case 'drop':
      return { ...REST, opacity: 0, y: -a };
    case 'slide-start':
      return { ...REST, opacity: 0, x: -a };
    case 'slide-end':
      return { ...REST, opacity: 0, x: a };
    case 'zoom-in':
      return { ...REST, opacity: 0, scale: Math.max(0.05, 1 - a) };
    case 'zoom-out':
      return { ...REST, opacity: 0, scale: 1 + a };
    case 'reveal-up':
    case 'reveal-down':
    case 'reveal-start':
    case 'reveal-end':
    case 'iris':
      return { ...REST, clip: 1 };
  }
};

const mix = (a: LayerState, b: LayerState, t: number): LayerState => ({
  opacity: lerp(a.opacity, b.opacity, t),
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  scale: lerp(a.scale, b.scale, t),
  clip: lerp(a.clip, b.clip, t),
});

const progressIn = (motion: Pick<Motion, 'from' | 'to' | 'ease'>, u: number) =>
  ease(motion.ease, Math.min(1, Math.max(0, (u - motion.from) / (motion.to - motion.from))));

/** Combined enter/exit state of a layer at scene-local time `u` (drift excluded). */
export const layerStateAt = (
  layer: Pick<SceneLayer, 'enter' | 'exit'>,
  u: number,
  composition: Composition = 'landscape',
): LayerState => {
  let state = REST;
  const enter = motionFor(layer.enter, composition);
  const exit = motionFor(layer.exit, composition);
  if (enter) {
    state = mix(presetHiddenState(enter.preset, enter.amount), REST, progressIn(enter, u));
  }
  if (exit) {
    const out = mix(REST, presetHiddenState(exit.preset, exit.amount), progressIn(exit, u));
    // Nested wrappers in the renderer: opacities multiply, offsets and scales compose.
    state = {
      opacity: state.opacity * out.opacity,
      x: state.x + out.x,
      y: state.y + out.y,
      scale: state.scale * out.scale,
      clip: Math.max(state.clip, out.clip),
    };
  }
  return state;
};

/** Drift offsets travel from −½ to +½ of the drift so the scene's middle is the rest pose. */
export const driftAt = (
  drift: Drift,
  u: number,
): Omit<LayerState, 'opacity' | 'clip'> & { rotate: number } => {
  const t = progressIn(drift, u) - 0.5;
  return { x: drift.x * t, y: drift.y * t, scale: 1 + drift.zoom * t, rotate: drift.rotate * t };
};

export const isVisibleAt = (
  layer: Pick<SceneLayer, 'enter' | 'exit'>,
  u: number,
  composition: Composition = 'landscape',
): boolean => {
  const state = layerStateAt(layer, u, composition);
  return state.opacity > 0.001 && state.clip < 0.999;
};

/** Normalises a responsive value into both compositions. */
export const byComposition = <T extends object>(
  value: T | { readonly landscape: T; readonly portrait: T },
): Readonly<Record<Composition, T>> =>
  'landscape' in value && 'portrait' in value
    ? { landscape: value.landscape, portrait: value.portrait }
    : { landscape: value, portrait: value };

/** Screen-space bounds of a box (stage percent), before camera and motion. */
export const boxBounds = (
  box: Box,
): { left: number; right: number; top: number; bottom: number } => ({
  left: box.x - box.w / 2,
  right: box.x + box.w / 2,
  top: box.y - (box.h ?? 0) / 2,
  bottom: box.y + (box.h ?? 0) / 2,
});
