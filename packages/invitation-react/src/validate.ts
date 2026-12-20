import {
  TemplateContractError,
  type TemplateManifest,
  type SectionType,
} from '@everlune/invitation-core';
import type { ReactTemplate } from './types';

const STYLESHEET_ID = /^[a-z0-9][a-z0-9._-]{0,127}$/;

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
  for (const type of declared) {
    if (typeof implementation.sections[type] !== 'function') {
      problems.push(`section "${type}" is declared in the manifest but has no component`);
    }
  }
  for (const type of Object.keys(implementation.sections) as SectionType[]) {
    if (!declared.has(type))
      problems.push(`section "${type}" has a component but is not declared in sections.order`);
  }
  if (problems.length > 0) throw new TemplateContractError(manifest.id, problems);
};
