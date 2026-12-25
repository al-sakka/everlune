import { createTemplateRegistry, type TemplateEntry } from '@everlune/invitation-core';
import { validateReactTemplate, type ReactTemplate } from '@everlune/invitation-react';
import { andalusManifest } from './templates/andalus/manifest';
import { celestialManifest } from './templates/celestial/manifest';
import { decoManifest } from './templates/deco/manifest';
import { dunesManifest } from './templates/dunes/manifest';
import { floralManifest } from './templates/floral/manifest';
import { pearlManifest } from './templates/pearl/manifest';
import { voyageManifest } from './templates/voyage/manifest';

/**
 * Every template available to the platform. Manifests are imported eagerly (small, pure
 * data); implementations are dynamic imports, so a page only loads the template it renders.
 *
 * Adding a template = create its folder + add one entry here. The engine is never touched.
 */
export const TEMPLATE_ENTRIES: readonly TemplateEntry<ReactTemplate>[] = [
  {
    manifest: floralManifest,
    load: () => import('./templates/floral/template').then((module) => module.default),
  },
  {
    manifest: celestialManifest,
    load: () => import('./templates/celestial/template').then((module) => module.default),
  },
  {
    manifest: decoManifest,
    load: () => import('./templates/deco/template').then((module) => module.default),
  },
  {
    manifest: andalusManifest,
    load: () => import('./templates/andalus/template').then((module) => module.default),
  },
  {
    manifest: pearlManifest,
    load: () => import('./templates/pearl/template').then((module) => module.default),
  },
  {
    manifest: voyageManifest,
    load: () => import('./templates/voyage/template').then((module) => module.default),
  },
  {
    manifest: dunesManifest,
    load: () => import('./templates/dunes/template').then((module) => module.default),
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
