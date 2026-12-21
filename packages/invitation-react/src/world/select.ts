import {
  resolveTimeline,
  type RenderContext,
  type ResolvedSection,
  type Timeline,
} from '@everlune/invitation-core';
import type { SectionMap, TemplateWorld, WorldScene } from './types';

export const sectionMap = (sections: readonly ResolvedSection[]): SectionMap => {
  const map: Record<string, ResolvedSection> = {};
  for (const section of sections) map[section.type] = section;
  return map;
};

const plays = (scene: WorldScene, sections: SectionMap, context: RenderContext): boolean => {
  if (scene.when) return scene.when(sections, context);
  if (scene.covers.length === 0) return true;
  return scene.covers.some((type) => sections[type] !== undefined);
};

export interface WorldPlan {
  readonly sections: SectionMap;
  readonly scenes: readonly WorldScene[];
  readonly timeline: Timeline;
}

/**
 * Chooses the scenes that play for an invitation and lays out their timeline. Pure and
 * deterministic: the same context always yields the same plan.
 */
export const planWorld = (world: TemplateWorld, context: RenderContext): WorldPlan => {
  const sections = sectionMap(context.sections);
  let scenes = world.scenes.filter((scene) => plays(scene, sections, context));
  // A world always has an opening scene, even for an invitation with almost no content.
  if (scenes.length === 0) scenes = world.scenes.slice(0, 1);
  const timeline = resolveTimeline(
    world.definition,
    scenes.map((scene) => ({
      scene: scene.id,
      beats: Math.max(0, Math.floor(scene.beats?.(sections, context) ?? 0)),
    })),
  );
  return { sections, scenes, timeline };
};
