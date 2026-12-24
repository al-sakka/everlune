import { z } from 'zod';
import { semver, slug } from '../schemas/primitives';
import { EASING_NAMES } from './easing';

/**
 * Scroll-World definitions: declarative, template-authored choreography for a scroll-driven
 * "camera flight" through a sequence of scenes. Definitions are pure data (numbers and enums),
 * validated here, and never contain CSS, markup or code. The engine turns them into animation
 * parameters; templates supply the content that fills each layer.
 *
 * Coordinate system — all numbers are unitless and resolve against the viewport-sized stage:
 *   - positions/sizes: percent of stage width (x, w) or height (y, h); x is measured from the
 *     inline-start edge, so compositions mirror automatically in right-to-left documents
 *   - camera x/y: percent of stage width/height the camera has moved from centre
 *   - zoom: scale factor (1 = neutral); rotate: degrees (mirrored in RTL)
 *   - durations: "screens" of scroll (1 = one viewport height)
 */

const finite = (min: number, max: number) => z.number().min(min).max(max);

/** Unit interval, for scene-local times. */
const unitTime = finite(0, 1);

export const cameraStateSchema = z.strictObject({
  x: finite(-300, 300).default(0),
  y: finite(-300, 300).default(0),
  zoom: finite(0.2, 8).default(1),
  rotate: finite(-45, 45).default(0),
});

export const easingNameSchema = z.enum(EASING_NAMES);

export const cameraMoveSchema = z.strictObject({
  from: cameraStateSchema.prefault({}),
  to: cameraStateSchema.prefault({}),
  ease: easingNameSchema.default('cinematic'),
});

const boxShape = z.strictObject({
  /** Centre, percent of stage width from the inline-start edge. */
  x: finite(-100, 200),
  /** Centre, percent of stage height from the top. */
  y: finite(-100, 200),
  /** Width, percent of stage width. */
  w: finite(1, 400),
  /** Height, percent of stage height. Omit for content-sized layers (text). */
  h: finite(1, 400).optional(),
  /**
   * Width ÷ height, instead of `h`, for frames whose shape must not change with the screen's
   * proportions (circles, arches, portrait frames).
   */
  aspect: finite(0.2, 5).optional(),
  /**
   * Portrait compositions only, with `aspect`: on a stage shorter than the 390×844 phone the
   * composition is drawn on (a phone browser with its toolbars showing), shrink with the height
   * too, so a print never grows into the text above and below it. Leave it off for frames that
   * text sits inside (wreaths, rings): the text keeps its size, so its frame must too.
   */
  fitHeight: z.boolean().default(false),
  /** Static rotation in degrees (mirrored in RTL). */
  rotate: finite(-45, 45).default(0),
});

export const boxSchema = boxShape
  .refine((box) => box.h === undefined || box.aspect === undefined, {
    error: 'a box sets either h or aspect, not both',
  })
  .refine((box) => !box.fitHeight || box.aspect !== undefined, {
    error: 'fitHeight needs an aspect',
  });

/**
 * A value that may differ between the landscape (desktop, tablet landscape) and portrait
 * (phones) compositions. A bare value applies to both.
 */
const responsive = <T extends z.ZodType>(schema: T) =>
  z.union([z.strictObject({ landscape: schema, portrait: schema }), schema]);

export const MOTION_PRESETS = [
  'fade',
  'rise',
  'drop',
  'slide-start',
  'slide-end',
  'zoom-in',
  'zoom-out',
  'reveal-up',
  'reveal-down',
  'reveal-start',
  'reveal-end',
  'iris',
] as const;

export const motionSchema = z
  .strictObject({
    preset: z.enum(MOTION_PRESETS),
    /** Scene-local window (0 = scene start, 1 = scene end). */
    from: unitTime,
    to: unitTime,
    /**
     * Preset strength: distance in percent of the stage for movement presets, scale delta for
     * zoom presets. Ignored by fade and reveals.
     */
    amount: finite(0, 200).optional(),
    ease: easingNameSchema.default('gentle'),
  })
  .refine((m) => m.to > m.from, { error: 'motion window must have to > from' });

/** Continuous movement over a window: Ken Burns on photographs, drifting ornaments. */
export const driftSchema = z
  .strictObject({
    x: finite(-200, 200).default(0),
    y: finite(-200, 200).default(0),
    zoom: finite(-0.9, 3).default(0),
    rotate: finite(-360, 360).default(0),
    from: unitTime.default(0),
    to: unitTime.default(1),
    ease: easingNameSchema.default('linear'),
  })
  .refine((d) => d.to > d.from, { error: 'drift window must have to > from' });

/**
 * Repetition for data-driven content (story paragraphs, milestones, gallery photos): the layer
 * is instantiated once per beat, and beat `i` of `n` owns slice `i` of the window, each slice
 * overlapping its neighbours by `overlap` (as a fraction of a slice).
 */
export const beatsSchema = z
  .strictObject({
    from: unitTime,
    to: unitTime,
    overlap: finite(0, 0.9).default(0.25),
  })
  .refine((b) => b.to > b.from, { error: 'beats window must have to > from' });

/**
 * Entrance or exit, optionally choreographed differently per composition. In the object form a
 * composition without a motion keeps the layer at rest there; both compositions must then use
 * the same kind of motion (movement presets, or clip reveals).
 */
export const responsiveMotionSchema = z.union([
  z.strictObject({ landscape: motionSchema.optional(), portrait: motionSchema.optional() }),
  motionSchema,
]);

/** The motion a layer uses in one composition. */
export const motionFor = (
  value: z.output<typeof responsiveMotionSchema> | undefined,
  composition: 'landscape' | 'portrait',
): z.output<typeof motionSchema> | undefined => {
  if (!value) return undefined;
  return 'preset' in value ? value : value[composition];
};

const CLIP_PRESET_NAMES: ReadonlySet<string> = new Set([
  'reveal-up',
  'reveal-down',
  'reveal-start',
  'reveal-end',
  'iris',
]);

export const layerSchema = z.strictObject({
  id: slug,
  box: responsive(boxSchema),
  /** Hide the layer in one composition (e.g. a secondary photo on phones). */
  hide: z.enum(['landscape', 'portrait']).optional(),
  enter: responsiveMotionSchema.optional(),
  exit: responsiveMotionSchema.optional(),
  drift: responsive(driftSchema).optional(),
  beats: beatsSchema.optional(),
});

export const TRANSITION_TYPES = ['dissolve', 'zoom', 'pan', 'rise', 'veil'] as const;

/**
 * How a scene hands over to the next one. The two scenes overlap for `length` screens of
 * scroll; during the overlap the outgoing and incoming scenes are choreographed together:
 *
 *   dissolve  overlapping fades (incoming leads, outgoing trails: no empty frame)
 *   zoom      camera pushes into `origin` on the outgoing scene; the incoming one settles in
 *   pan       the world slides toward the inline-start side; the next scene arrives from the end
 *   rise      a crane move: the outgoing scene lifts away slower than the incoming one rises
 *   veil      hard swap at the midpoint, meant to be covered by a foreground layer passing the
 *             camera (the template animates that layer in the incoming scene)
 */
export const transitionSchema = z.strictObject({
  type: z.enum(TRANSITION_TYPES),
  length: finite(0.2, 3),
  /** Focus point for `zoom`, percent of the stage. */
  origin: z.strictObject({ x: finite(0, 100), y: finite(0, 100) }).optional(),
  /** Zoom factor for `zoom` (default 2.2) or travel for `pan`/`rise` (percent, default 100). */
  strength: finite(0.1, 6).optional(),
});

export const sceneSchema = z.strictObject({
  id: slug,
  /** Base scroll length in screens. */
  length: finite(0.5, 10),
  /** Extra screens per beat, for scenes with data-driven content. */
  perBeat: finite(0, 4).default(0),
  /**
   * Scene-local time at which the composition is complete (every layer has entered and none
   * has left yet). Used as the scroll target when a scene is jumped to or receives focus.
   */
  rest: unitTime.default(0.5),
  camera: responsive(cameraMoveSchema).prefault({}),
  layers: z.array(layerSchema).max(40).default([]),
  transition: transitionSchema.optional(),
});

export const PLANES = ['back', 'mid', 'front', 'screen'] as const;

export const scrollWorldSettingsSchema = z.strictObject({
  /**
   * Camera depth factor per plane: 1 moves with the camera, < 1 lags behind (background),
   * > 1 overshoots (foreground), 0 is fixed to the screen (typography).
   */
  depth: z
    .strictObject({
      back: finite(0, 1).default(0.45),
      mid: finite(0, 2).default(1),
      front: finite(1, 3).default(1.6),
      screen: finite(0, 0.5).default(0),
    })
    .prefault({}),
});

export const scrollWorldDefinitionSchema = z
  .strictObject({
    id: slug,
    version: semver,
    settings: scrollWorldSettingsSchema.prefault({}),
    scenes: z.array(sceneSchema).min(1).max(24),
  })
  .superRefine((definition, ctx) => {
    const sceneIds = new Set<string>();
    definition.scenes.forEach((scene, index) => {
      if (sceneIds.has(scene.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['scenes', index, 'id'],
          message: `duplicate scene id "${scene.id}"`,
        });
      }
      sceneIds.add(scene.id);
      const layerIds = new Set<string>();
      scene.layers.forEach((layer, layerIndex) => {
        if (layerIds.has(layer.id)) {
          ctx.addIssue({
            code: 'custom',
            path: ['scenes', index, 'layers', layerIndex, 'id'],
            message: `duplicate layer id "${layer.id}" in scene "${scene.id}"`,
          });
        }
        layerIds.add(layer.id);
        for (const composition of ['landscape', 'portrait'] as const) {
          const enter = motionFor(layer.enter, composition);
          const exit = motionFor(layer.exit, composition);
          if (enter && exit && exit.from < enter.to) {
            ctx.addIssue({
              code: 'custom',
              path: ['scenes', index, 'layers', layerIndex, 'exit'],
              message: `layer "${layer.id}" starts leaving before it has finished entering (${composition})`,
            });
          }
        }
        for (const key of ['enter', 'exit'] as const) {
          const kinds = new Set(
            (['landscape', 'portrait'] as const)
              .map((composition) => motionFor(layer[key], composition))
              .filter((motion) => motion !== undefined)
              .map((motion) => CLIP_PRESET_NAMES.has(motion.preset)),
          );
          if (kinds.size > 1) {
            ctx.addIssue({
              code: 'custom',
              path: ['scenes', index, 'layers', layerIndex, key],
              message: `layer "${layer.id}" mixes a clip reveal and a movement preset across compositions`,
            });
          }
        }
      });
      if (scene.transition && scene.transition.length > scene.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['scenes', index, 'transition', 'length'],
          message: `transition of "${scene.id}" is longer than the scene itself`,
        });
      }
    });
  });

export type CameraState = z.output<typeof cameraStateSchema>;
export type CameraMove = z.output<typeof cameraMoveSchema>;
export type Box = z.output<typeof boxSchema>;
export type Motion = z.output<typeof motionSchema>;
export type MotionPreset = (typeof MOTION_PRESETS)[number];
export type Drift = z.output<typeof driftSchema>;
export type Beats = z.output<typeof beatsSchema>;
export type SceneLayer = z.output<typeof layerSchema>;
export type SceneTransition = z.output<typeof transitionSchema>;
export type TransitionType = (typeof TRANSITION_TYPES)[number];
export type ScrollWorldScene = z.output<typeof sceneSchema>;
export type ScrollWorldSettings = z.output<typeof scrollWorldSettingsSchema>;
export type ScrollWorldDefinition = z.output<typeof scrollWorldDefinitionSchema>;
export type ScrollWorldDefinitionInput = z.input<typeof scrollWorldDefinitionSchema>;
export type Plane = (typeof PLANES)[number];
export type Composition = 'landscape' | 'portrait';

/**
 * Validates a scroll-world definition and applies defaults. Template modules call this at
 * import time, so an invalid definition fails on first load rather than rendering wrongly.
 */
export const defineScrollWorld = (
  input: DeepReadonly<ScrollWorldDefinitionInput>,
): ScrollWorldDefinition => scrollWorldDefinitionSchema.parse(input);

/** Accepts `as const` literals (readonly tuples and objects) as definition input. */
export type DeepReadonly<T> = T extends (infer U)[]
  ? readonly DeepReadonly<U>[]
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;
