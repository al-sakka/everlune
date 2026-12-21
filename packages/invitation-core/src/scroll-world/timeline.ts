import {
  motionFor,
  type Composition,
  type SceneLayer,
  type ScrollWorldDefinition,
  type ScrollWorldScene,
  type SceneTransition,
} from './schema';

/**
 * Timeline model. Scroll is measured in "screens" (viewport heights). Scenes are laid end to
 * end and overlap by their transition length, so a hand-over always has both scenes on stage:
 *
 *   scene A  [==========]
 *   scene B          [=============]        overlap = A.transition.length
 *   scene C                      [=======]
 *            0                            total
 *
 * Global progress p ∈ [0, 1] is position ÷ total. The world element is `total + 1` screens
 * tall: the extra screen is the viewport itself, so the sticky stage spans exactly `total`
 * screens of scroll (the CSS `contain` view-timeline range).
 */

/** A scene chosen for one invitation, with its data-driven beat count. */
export interface SceneInstance {
  readonly scene: string;
  readonly beats?: number;
}

export interface TimelineScene {
  readonly id: string;
  readonly index: number;
  readonly definition: ScrollWorldScene;
  readonly beats: number;
  /** Start, end and length in screens. */
  readonly start: number;
  readonly end: number;
  readonly length: number;
  /** Hand-over from the previous scene (absent for the first). */
  readonly transitionIn?: SceneTransition & { readonly overlap: number };
  /** Hand-over to the next scene (absent for the last). */
  readonly transitionOut?: SceneTransition & { readonly overlap: number };
}

export interface Timeline {
  readonly scenes: readonly TimelineScene[];
  /** Total scroll length of the experience, in screens. */
  readonly total: number;
  /** Height of the world element, in screens (`total + 1`). */
  readonly screens: number;
}

export class TimelineError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TimelineError';
  }
}

/** Longest overlap allowed, as a share of the shorter neighbour (keeps each scene's own time). */
const MAX_OVERLAP_SHARE = 0.75;

export const sceneLength = (scene: ScrollWorldScene, beats: number): number =>
  scene.length + scene.perBeat * Math.max(0, beats);

export const resolveTimeline = (
  definition: ScrollWorldDefinition,
  instances: readonly SceneInstance[],
): Timeline => {
  if (instances.length === 0) throw new TimelineError('a timeline needs at least one scene');
  const byId = new Map(definition.scenes.map((scene) => [scene.id, scene]));
  const seen = new Set<string>();
  const resolved = instances.map((instance) => {
    const scene = byId.get(instance.scene);
    if (!scene) {
      throw new TimelineError(`scene "${instance.scene}" is not defined in "${definition.id}"`);
    }
    if (seen.has(instance.scene)) {
      throw new TimelineError(`scene "${instance.scene}" appears more than once`);
    }
    seen.add(instance.scene);
    const beats = Math.max(0, Math.floor(instance.beats ?? 0));
    return { scene, beats, length: sceneLength(scene, beats) };
  });

  const scenes: TimelineScene[] = [];
  let start = 0;
  resolved.forEach(({ scene, beats, length }, index) => {
    const previous = scenes[index - 1];
    const next = resolved[index + 1];
    const end = start + length;
    const transitionOut =
      scene.transition && next
        ? {
            ...scene.transition,
            overlap: Math.min(
              scene.transition.length,
              Math.min(length, next.length) * MAX_OVERLAP_SHARE,
            ),
          }
        : undefined;
    scenes.push({
      id: scene.id,
      index,
      definition: scene,
      beats,
      start,
      end,
      length,
      ...(previous?.transitionOut ? { transitionIn: previous.transitionOut } : {}),
      ...(transitionOut ? { transitionOut } : {}),
    });
    start = end - (transitionOut?.overlap ?? 0);
  });

  const last = scenes[scenes.length - 1];
  const total = last ? last.end : 0;
  return { scenes, total, screens: total + 1 };
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Normalised progress for a scroll position — the same mapping the browser applies for the
 * world's `contain` view-timeline range: 0 when the world's top meets the viewport top, 1 when
 * its bottom meets the viewport bottom.
 */
export const progressAt = (
  scrollTop: number,
  worldTop: number,
  worldHeight: number,
  viewportHeight: number,
): number => {
  const range = worldHeight - viewportHeight;
  if (range <= 0) return 0;
  return clamp01((scrollTop - worldTop) / range);
};

/** Inverse of {@link progressAt}: the scroll position at which progress `p` is reached. */
export const scrollTopFor = (
  progress: number,
  worldTop: number,
  worldHeight: number,
  viewportHeight: number,
): number => worldTop + clamp01(progress) * Math.max(0, worldHeight - viewportHeight);

/** Scene-local time (0–1) at global progress `p`, clamped to the scene. */
export const localTime = (scene: TimelineScene, timeline: Timeline, progress: number): number =>
  clamp01((progress * timeline.total - scene.start) / scene.length);

/** Global progress at which a scene reaches scene-local time `u`. */
export const globalProgress = (scene: TimelineScene, timeline: Timeline, u: number): number =>
  timeline.total === 0 ? 0 : (scene.start + clamp01(u) * scene.length) / timeline.total;

/** Scenes on stage at progress `p` (one, or two during a hand-over). */
export const scenesAt = (timeline: Timeline, progress: number): readonly TimelineScene[] => {
  const position = clamp01(progress) * timeline.total;
  const on = timeline.scenes.filter((s) => position >= s.start && position <= s.end);
  return on.length > 0 ? on : timeline.scenes.slice(-1);
};

/** Where to scroll to show a scene fully composed (its `rest` time). */
export const restProgress = (scene: TimelineScene, timeline: Timeline): number =>
  globalProgress(scene, timeline, sceneRestTime(scene));

/**
 * Slice of a window owned by beat `index` of `count`. Neighbouring slices overlap by
 * `overlap` × slice, so one beat is leaving while the next arrives.
 */
export const beatWindow = (
  window: { readonly from: number; readonly to: number; readonly overlap: number },
  index: number,
  count: number,
): { from: number; to: number } => {
  if (count <= 1) return { from: window.from, to: window.to };
  const span = window.to - window.from;
  // n slices of width w, consecutive starts w × (1 − overlap) apart, filling the window.
  const width = span / (count - (count - 1) * window.overlap);
  const step = width * (1 - window.overlap);
  const from = window.from + step * Math.min(Math.max(index, 0), count - 1);
  return { from, to: Math.min(window.to, from + width) };
};

/** Maps a time inside a sub-window back to the enclosing (scene-local) time. */
export const withinWindow = (window: { from: number; to: number }, t: number): number =>
  window.from + (window.to - window.from) * t;

const clamp = (value: number, lo: number, hi: number) => Math.min(Math.max(value, lo), hi);

/**
 * Scene-local time at which the scene is composed: its declared `rest`, moved out of the
 * hand-overs so neither neighbour is still on stage.
 */
export const sceneRestTime = (scene: TimelineScene): number => {
  const lo = (scene.transitionIn?.overlap ?? 0) / scene.length;
  const hi = 1 - (scene.transitionOut?.overlap ?? 0) / scene.length;
  return hi >= lo ? clamp(scene.definition.rest, lo, hi) : (lo + hi) / 2;
};

/**
 * Scene-local time at which one layer instance is fully on stage in a composition: as close to
 * the scene's rest as the layer's own entrance and exit (inside its beat window) allow. The
 * scroll target for keyboard focus, so a focused control is never mid-fade.
 */
export const layerRestTime = (
  layer: Pick<SceneLayer, 'enter' | 'exit'>,
  scene: TimelineScene,
  composition: Composition,
  window: { readonly from: number; readonly to: number } = { from: 0, to: 1 },
): number => {
  const span = window.to - window.from;
  const shown = window.from + span * (motionFor(layer.enter, composition)?.to ?? 0);
  const leaves = window.from + span * (motionFor(layer.exit, composition)?.from ?? 1);
  const lo = (scene.transitionIn?.overlap ?? 0) / scene.length;
  const hi = 1 - (scene.transitionOut?.overlap ?? 0) / scene.length;
  const target = clamp(sceneRestTime(scene), shown, leaves);
  const a = Math.max(shown, lo);
  const b = Math.min(leaves, hi);
  return a <= b ? clamp(target, a, b) : target;
};
