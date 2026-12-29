import {
  beatLayer,
  beatWindow,
  byComposition,
  layerRestTime,
  layerStyle,
  sceneRestTime,
  planeDepth,
  planeVars,
  sceneVars,
  transitionStyle,
  type CssVars,
  type Plane as PlaneName,
  type SceneLayer,
} from '@everlune/invitation-core';
import type { CSSProperties, ReactNode } from 'react';
import type { SceneHandle } from './types';

const style = (vars: CssVars): CSSProperties => vars;

const round = (value: number) => Math.round(value * 1000) / 1000;

export interface SceneProps {
  readonly scene: SceneHandle;
  /**
   * Class for the scene's set: the full-stage element that carries its background and type
   * defaults. It sits inside the hand-over wrappers, so it arrives and leaves with the scene.
   */
  readonly className?: string | undefined;
  /** Accessible name for the scene region, when it has no heading of its own. */
  readonly label?: string | undefined;
  readonly children: ReactNode;
}

/**
 * Root of a scene. Carries the scene's window and flow displacement, and wraps the content in
 * the outgoing/incoming "shot" elements that play the hand-over to and from its neighbours.
 */
export function Scene({ scene, className, label, children }: SceneProps) {
  const { scene: instance, timeline } = scene;
  const enter = transitionStyle(instance, timeline, 'in');
  const leave = transitionStyle(instance, timeline, 'out');
  let content: ReactNode = (
    <div className={className ? `sw-set ${className}` : 'sw-set'}>{children}</div>
  );
  if (enter) {
    content = (
      <div className="sw-shot" data-sw-t={`${enter.type}-in`} style={style(enter.vars)}>
        {content}
      </div>
    );
  }
  if (leave) {
    content = (
      <div className="sw-shot" data-sw-t={`${leave.type}-out`} style={style(leave.vars)}>
        {content}
      </div>
    );
  }
  const rest = instance.start + sceneRestTime(instance) * instance.length;
  return (
    <section
      className="sw-scene"
      data-sw-scene={instance.id}
      data-sw-rest={round(rest)}
      // Far below the first screen: skipped until the guest comes near (WorldSleep).
      data-sw-asleep={instance.start > 1.25 ? '' : undefined}
      aria-label={label}
      style={style(sceneVars(instance, timeline))}
    >
      {content}
    </section>
  );
}

const isStill = (scene: SceneHandle, depth: number): boolean => {
  if (depth === 0) return true;
  const camera = byComposition(scene.scene.definition.camera);
  return [camera.landscape, camera.portrait].every(
    ({ from, to }) =>
      from.x === to.x &&
      from.y === to.y &&
      from.zoom === to.zoom &&
      from.rotate === to.rotate &&
      from.x === 0 &&
      from.y === 0 &&
      from.zoom === 1 &&
      from.rotate === 0,
  );
};

export interface PlaneProps {
  readonly scene: SceneHandle;
  /** Depth plane: `back` moves least with the camera, `front` most, `screen` not at all. */
  readonly depth: PlaneName;
  readonly className?: string | undefined;
  readonly children: ReactNode;
}

/** A depth plane: everything inside moves with the scene camera, scaled by the plane's depth. */
export function Plane({ scene, depth, className, children }: PlaneProps) {
  const factor = planeDepth(scene.world.settings, depth);
  const still = isStill(scene, factor);
  return (
    <div
      className={className ? `sw-plane ${className}` : 'sw-plane'}
      data-sw-plane={depth}
      data-sw-still={still ? '' : undefined}
      style={still ? undefined : style(planeVars(scene.scene, depth, scene.world))}
    >
      {children}
    </div>
  );
}

/**
 * Where (in screens) this layer is fully on stage, for the landscape and portrait compositions:
 * the scroll target when keyboard focus moves into it. Omitted when that is the scene's rest.
 */
const restAttribute = (
  scene: SceneHandle,
  layer: SceneLayer,
  beat: number | undefined,
  count: number,
): string | undefined => {
  if (!layer.enter && !layer.exit && !layer.beats) return undefined;
  const { scene: instance } = scene;
  const window =
    layer.beats && beat !== undefined ? beatWindow(layer.beats, beat, count) : { from: 0, to: 1 };
  const at = (composition: 'landscape' | 'portrait') =>
    round(instance.start + layerRestTime(layer, instance, composition, window) * instance.length);
  return `${String(at('landscape'))} ${String(at('portrait'))}`;
};

export interface LayerProps {
  readonly scene: SceneHandle;
  /** Layer id in the scene definition. */
  readonly id: string;
  /** For beat layers: which beat this instance is (0-based). */
  readonly beat?: number | undefined;
  /**
   * Number of beats this layer is repeated for, when it differs from the scene's beat count
   * (e.g. a scene with paragraph beats and milestone beats on separate layers).
   */
  readonly of?: number | undefined;
  /**
   * Pure decoration: hidden from assistive technology, never interactive, and placed behind the
   * content in the static (reduced-motion) presentation.
   */
  readonly decor?: boolean | undefined;
  /** Render only in one presentation (e.g. a cinematic-only flourish). */
  readonly only?: 'cinematic' | 'static' | undefined;
  readonly className?: string | undefined;
  readonly children?: ReactNode;
}

/**
 * A positioned element of a scene. Its box, entrance, exit and drift come from the definition;
 * the wrappers that play them are only rendered when the layer uses them.
 */
export function Layer({ scene, id, beat, of, decor, only, className, children }: LayerProps) {
  const defined = scene.scene.definition.layers.find((layer) => layer.id === id);
  if (!defined) {
    throw new Error(`Layer "${id}" is not defined in scene "${scene.scene.id}"`);
  }
  const count = Math.max(1, of ?? scene.scene.beats);
  const slice = beat === undefined ? undefined : { index: beat, count };
  const definition = slice ? beatLayer(defined, scene.scene, scene.timeline, slice) : defined;
  const compiled = layerStyle(definition, scene.scene, scene.timeline, slice);
  let content = children;
  if (compiled.drift) content = <div className="sw-drift">{content}</div>;
  if (compiled.enter) {
    content = (
      <div className="sw-in" data-sw-kind={compiled.enter}>
        {content}
      </div>
    );
  }
  if (compiled.exit) {
    content = (
      <div className="sw-out" data-sw-kind={compiled.exit}>
        {content}
      </div>
    );
  }
  return (
    <div
      className={className ? `sw-layer ${className}` : 'sw-layer'}
      data-sw-layer={id}
      data-sw-beat={beat === undefined ? undefined : `${String(beat)}/${String(count)}`}
      data-sw-at={decor ? undefined : restAttribute(scene, definition, beat, count)}
      data-sw-hide={compiled.hide}
      data-sw-decor={decor ? '' : undefined}
      data-sw-only={only}
      aria-hidden={decor ? true : undefined}
      style={style(compiled.vars)}
    >
      {content}
    </div>
  );
}
