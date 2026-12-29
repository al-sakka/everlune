import { SCROLL_WORLD_CSS, worldVars, type RenderContext } from '@everlune/invitation-core';
import type { ReactNode } from 'react';
import { planWorld } from './select';
import type { TemplateWorld } from './types';
import { WorldFocus } from './WorldFocus';
import { WorldSleep } from './WorldSleep';
import { WorldSnap } from './WorldSnap';

/** FNV-1a, so the stylesheet id changes whenever the engine CSS does. */
const hash = (text: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
};

export const SCROLL_WORLD_STYLESHEET_ID = `everlune-scroll-world-${hash(SCROLL_WORLD_CSS)}`;

export interface ScrollWorldProps {
  readonly world: TemplateWorld;
  readonly context: RenderContext;
  readonly className?: string | undefined;
  /**
   * Host content along the bottom of the last scene. Inside the stage on purpose: anything after
   * the world would let the page scroll past the timeline's end, where scenes stop taking taps.
   */
  readonly footer?: ReactNode;
}

/**
 * Renders an invitation as a scroll-world: a sticky stage on which the chosen scenes play
 * against native scroll. All motion is declarative CSS compiled from the definition; the only
 * scripts are a tiny keyboard-focus helper, the scroll stops that keep sections from being
 * skipped, and the one that puts far-off scenes to sleep. Without support for scroll-driven animations, with
 * reduced motion, or on short viewports the same markup renders as a static sequence of
 * full-height scenes.
 */
export function ScrollWorld({ world, context, className, footer }: ScrollWorldProps) {
  const plan = planWorld(world, context);
  const { timeline, scenes, sections } = plan;
  const end = timeline.total.toFixed(2);
  const motion = context.motion === 'full' ? 'full' : 'static';
  return (
    <>
      <style href={SCROLL_WORLD_STYLESHEET_ID} precedence="everlune-template">
        {SCROLL_WORLD_CSS}
      </style>
      <div
        className={className ? `sw-world ${className}` : 'sw-world'}
        data-sw-world={world.definition.id}
        data-sw-motion={motion}
        data-sw-scenes={timeline.scenes.length}
        style={worldVars(timeline)}
      >
        <div className="sw-stage">
          {scenes.map((entry, index) => {
            const instance = timeline.scenes[index];
            if (!instance) return null;
            const { Component } = entry;
            return (
              <Component
                key={entry.id}
                context={context}
                sections={sections}
                scene={{
                  world: world.definition,
                  timeline,
                  scene: instance,
                  first: index === 0,
                }}
              />
            );
          })}
          {footer ? (
            <div
              className="sw-foot"
              // Fully shown at the world's end: where keyboard focus scrolls to (WorldFocus).
              data-sw-at={`${end} ${end}`}
            >
              {footer}
            </div>
          ) : null}
        </div>
        {motion === 'full' ? (
          <>
            <WorldFocus />
            <WorldSnap />
            <WorldSleep />
          </>
        ) : null}
      </div>
    </>
  );
}
