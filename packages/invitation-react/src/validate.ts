import {
  scrollWorldDefinitionSchema,
  TemplateContractError,
  type TemplateManifest,
  type SectionType,
} from '@everlune/invitation-core';
import type { ReactTemplate } from './types';
import type { TemplateWorld } from './world/types';

const STYLESHEET_ID = /^[a-z0-9][a-z0-9._-]{0,127}$/;

const validateWorld = (declared: ReadonlySet<SectionType>, world: TemplateWorld): string[] => {
  const problems: string[] = [];
  const parsed = scrollWorldDefinitionSchema.safeParse(world.definition);
  if (!parsed.success) {
    problems.push(
      ...parsed.error.issues.map(
        (issue) => `world.definition.${issue.path.join('.')}: ${issue.message}`,
      ),
    );
  }
  const defined = new Set(world.definition.scenes.map((scene) => scene.id));
  const covered = new Set<SectionType>();
  const seen = new Set<string>();
  if (world.scenes.length === 0) problems.push('world.scenes must not be empty');
  for (const scene of world.scenes) {
    if (!defined.has(scene.id))
      problems.push(`world scene "${scene.id}" is not defined in the world definition`);
    if (seen.has(scene.id)) problems.push(`world scene "${scene.id}" is registered twice`);
    seen.add(scene.id);
    if (typeof scene.Component !== 'function')
      problems.push(`world scene "${scene.id}" must have a Component`);
    for (const type of scene.covers) {
      if (!declared.has(type))
        problems.push(`world scene "${scene.id}" covers "${type}", which is not in sections.order`);
      covered.add(type);
    }
  }
  for (const type of declared) {
    if (!covered.has(type)) problems.push(`section "${type}" is not covered by any world scene`);
  }
  return problems;
};

/**
 * Verifies that a loaded React implementation matches its manifest. Plugged into the core
 * registry via `validateImplementation`, so a mismatch fails loudly on first load.
 */
export const validateReactTemplate = (
  manifest: TemplateManifest,
  implementation: ReactTemplate,
): void => {
  const problems: string[] = [];
  if (typeof implementation.Frame !== 'function')
    problems.push('implementation.Frame must be a component');
  const { stylesheet } = implementation;
  if (stylesheet !== undefined) {
    if (!STYLESHEET_ID.test(stylesheet.id))
      problems.push(`stylesheet.id "${stylesheet.id}" must match ${String(STYLESHEET_ID)}`);
    // The CSS is emitted as raw text inside <style>; a closing tag would end the element early.
    if (/<\/style/i.test(stylesheet.css))
      problems.push('stylesheet.css must not contain "</style"');
  }
  const declared = new Set<SectionType>(manifest.sections.order);
  if (implementation.world) {
    problems.push(...validateWorld(declared, implementation.world));
  } else {
    const sections = implementation.sections ?? {};
    for (const type of declared) {
      if (typeof sections[type] !== 'function') {
        problems.push(`section "${type}" is declared in the manifest but has no component`);
      }
    }
    for (const type of Object.keys(sections) as SectionType[]) {
      if (!declared.has(type))
        problems.push(`section "${type}" has a component but is not declared in sections.order`);
    }
  }
  if (problems.length > 0) throw new TemplateContractError(manifest.id, problems);
};
