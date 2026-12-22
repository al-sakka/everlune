/**
 * The styles customers can see and choose: one fictional couple's invitation, rendered live in
 * each. A style is a template plus, optionally, one of its theme presets (e.g. Floral's dark
 * mode). Shared by server routes and the client-side switcher (no server-only imports).
 */
export type ShowcaseTemplateId = 'floral' | 'floral-dark';
// Paused for now; add the id back here and uncomment its entry below to re-enable:
// | 'minimalist' | 'luxury'

export interface ShowcaseStyle {
  /** URL segment: `/showcase/<id>`. */
  readonly id: ShowcaseTemplateId;
  /** Template implementation id from the registry. */
  readonly template: string;
  /** Theme preset from the template's manifest; the template's defaults when absent. */
  readonly preset?: string;
  /** Short label for the switcher ("Light" / "Dark"). */
  readonly label: string;
  /** Full name ("Floral · Dark"). */
  readonly name: string;
  /** Switcher icon; on phones the switcher shows icons only, leaving the top centre free. */
  readonly icon: 'sun' | 'moon';
}

const FLORAL_LIGHT: ShowcaseStyle = {
  id: 'floral',
  template: 'floral',
  label: 'Light',
  name: 'Floral · Light',
  icon: 'sun',
};

export const SHOWCASE_TEMPLATES: readonly ShowcaseStyle[] = [
  FLORAL_LIGHT,
  {
    id: 'floral-dark',
    template: 'floral',
    preset: 'dark',
    label: 'Dark',
    name: 'Floral · Dark',
    icon: 'moon',
  },
  // Paused for now; Floral is the only template on offer.
  // { id: 'minimalist', template: 'minimalist', label: 'Minimalist', name: 'Minimalist' },
  // { id: 'luxury', template: 'luxury', label: 'Luxury', name: 'Luxury' },
];

/** The style the homepage leads with. Every style's full demo lives at `/showcase/<id>`. */
export const DEFAULT_SHOWCASE_TEMPLATE: ShowcaseTemplateId = 'floral';

export const isShowcaseTemplate = (id: string): id is ShowcaseTemplateId =>
  SHOWCASE_TEMPLATES.some((style) => style.id === id);

export const showcaseStyle = (id: ShowcaseTemplateId): ShowcaseStyle =>
  SHOWCASE_TEMPLATES.find((style) => style.id === id) ?? FLORAL_LIGHT;

export const showcaseHref = (id: ShowcaseTemplateId): string => `/showcase/${id}`;

/** Bare invitation for the homepage's phone preview (framable, same origin only). */
export const embedHref = (id: ShowcaseTemplateId): string => `/embed/${id}`;

export const createHref = (id?: ShowcaseTemplateId): string => {
  if (!id) return '/create';
  const style = showcaseStyle(id);
  return style.preset
    ? `/create?template=${style.template}&mode=${style.preset}`
    : `/create?template=${style.template}`;
};
