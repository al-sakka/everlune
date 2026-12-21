import type { RenderContext, ResolvedSectionOf, SectionType } from '@everlune/invitation-core';
import type { ReactNode } from 'react';
import type { TemplateWorld } from './world/types';

/**
 * The React half of the template contract. A template implementation provides a `Frame`
 * (page-level layout, landmarks, decoration) and one component per section type it declares
 * in its manifest. The adapter renders sections in the order resolved by the engine.
 *
 * Components should be synchronous server components: they receive fully resolved data and
 * must not fetch, read the clock or use client-only APIs. Interactivity goes through the
 * client islands this package exports (e.g. `Countdown`).
 */

export interface SectionProps<T extends SectionType> {
  readonly section: ResolvedSectionOf<T>;
  readonly context: RenderContext;
  /** Position in the rendered sequence (0-based), for alternating layouts. */
  readonly index: number;
}

export type SectionComponent<T extends SectionType> = (props: SectionProps<T>) => ReactNode;

export type SectionComponents = { readonly [K in SectionType]?: SectionComponent<K> };

export interface FrameProps {
  readonly context: RenderContext;
  readonly children: ReactNode;
}

/**
 * A template's compiled CSS. `InvitationView` emits it as a React 19 hoisted
 * `<style href precedence>`, so it is written once into `<head>` and only on pages that render
 * this template. `id` must change whenever `css` does (include a content hash) because React
 * deduplicates stylesheets by it.
 */
export interface TemplateStylesheet {
  readonly id: string;
  readonly css: string;
}

export interface ReactTemplate {
  readonly Frame: (props: FrameProps) => ReactNode;
  /**
   * One component per manifest section, rendered in the engine's resolved order. Not needed
   * when the template is a scroll-world (`world`), whose scenes present the sections instead.
   */
  readonly sections?: SectionComponents | undefined;
  /**
   * Renders the invitation as a cinematic scroll-world instead of a section list. Scenes must
   * cover every section the manifest declares.
   */
  readonly world?: TemplateWorld | undefined;
  /**
   * Styles that ship with the implementation. Templates should provide CSS this way rather than
   * importing stylesheets from component modules: bundlers attach imported CSS to every route
   * that can reach the module, and a registry route can reach every template.
   */
  readonly stylesheet?: TemplateStylesheet | undefined;
}

/** Identity helper that gives template authors full type inference. */
export const defineReactTemplate = <T extends ReactTemplate>(template: T): T => template;
