import type {
  RenderContext,
  ResolvedSectionOf,
  ScrollWorldDefinition,
  SectionType,
  Timeline,
  TimelineScene,
} from '@everlune/invitation-core';
import type { ReactNode } from 'react';

/** The resolved sections of one invitation, keyed by type (absent when disabled or empty). */
export type SectionMap = { readonly [K in SectionType]?: ResolvedSectionOf<K> };

/**
 * A scene's position in the invitation's timeline. Passed to `Scene`, `Plane` and `Layer`, which
 * compile it into the custom properties the engine stylesheet animates.
 */
export interface SceneHandle {
  readonly world: ScrollWorldDefinition;
  readonly timeline: Timeline;
  readonly scene: TimelineScene;
  /** True for the opening scene: its images load eagerly and it must be visible at rest. */
  readonly first: boolean;
}

export interface WorldSceneProps {
  readonly context: RenderContext;
  readonly sections: SectionMap;
  readonly scene: SceneHandle;
}

/**
 * Binds one scene of a scroll-world definition to the content it presents.
 *
 * `covers` lists the section types the scene presents. Every section in the template's
 * manifest must be covered by some scene, so no customer content is ever dropped.
 */
export interface WorldScene {
  /** Id of the scene in the definition. */
  readonly id: string;
  readonly covers: readonly SectionType[];
  /**
   * Whether the scene plays for this invitation. Defaults to "any covered section is present"
   * (or always, for scenes that cover nothing).
   */
  readonly when?: ((sections: SectionMap, context: RenderContext) => boolean) | undefined;
  /** Number of beats (repeated layer slices), e.g. one per milestone. Defaults to 0. */
  readonly beats?: ((sections: SectionMap, context: RenderContext) => number) | undefined;
  readonly Component: (props: WorldSceneProps) => ReactNode;
}

/** A template rendered as a scroll-world: a validated definition plus its scene components. */
export interface TemplateWorld {
  readonly definition: ScrollWorldDefinition;
  /** Scenes in playback order. */
  readonly scenes: readonly WorldScene[];
}
