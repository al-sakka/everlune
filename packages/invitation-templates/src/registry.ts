import { createTemplateRegistry, type TemplateEntry } from '@everlune/invitation-core';
import { validateReactTemplate, type ReactTemplate } from '@everlune/invitation-react';
import { luxuryManifest } from './templates/luxury/manifest';
import { floralManifest } from './templates/floral/manifest';
import { minimalistManifest } from './templates/minimalist/manifest';

/**
 * Every template available to the platform. Manifests are imported eagerly (small, pure
 * data); implementations are dynamic imports, so a page only loads the template it renders.
 *
 * Adding a template = create its folder + add one entry here. The engine is never touched.
 */
export const TEMPLATE_ENTRIES: readonly TemplateEntry<ReactTemplate>[] = [
  {
    manifest: minimalistManifest,
    load: () => import('./templates/minimalist/template').then((module) => module.default),
  },
  {
    manifest: floralManifest,
    load: () => import('./templates/floral/template').then((module) => module.default),
  },
  {
    manifest: luxuryManifest,
    load: () => import('./templates/luxury/template').then((module) => module.default),
  },
];

export const createEverluneTemplateRegistry = () => {
  const registry = createTemplateRegistry<ReactTemplate>({
    validateImplementation: validateReactTemplate,
  });
  for (const entry of TEMPLATE_ENTRIES) registry.register(entry);
  return registry;
};

/** Shared registry instance for applications. */
export const templateRegistry = createEverluneTemplateRegistry();
