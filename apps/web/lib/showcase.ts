import 'server-only';
import { getSample } from '@everlune/fixtures';
import { cache } from 'react';
import type { Both, Language } from './language';
import { invitationViewport } from './metadata';
import { pipeline } from './pipeline';
import { showcaseStyle, type ShowcaseTemplateId } from './showcase-templates';

/**
 * The showcase couple. Its story opens with childhood photos and ends in wedding clothes.
 * Real CC0 photography (docs/PHOTO_CREDITS.md); replace with model-released or
 * customer photography by replacing those files.
 */
const SHOWCASE_SAMPLE_IDS: Both<string> = { en: 'en-showcase', ar: 'ar-showcase' };
export const showcaseSampleId = (language: Language) => SHOWCASE_SAMPLE_IDS[language];

/** Not gated by the preview flag: the showcase is public marketing content. */
export const loadShowcase = cache(async (styleId: ShowcaseTemplateId, language: Language) => {
  const id = showcaseSampleId(language);
  const sample = getSample(id);
  if (!sample) throw new Error(`Showcase sample "${id}" is missing`);
  const style = showcaseStyle(styleId);
  const invitation = style.preset
    ? { ...sample.invitation, theme: { ...sample.invitation.theme, preset: style.preset } }
    : sample.invitation;
  return pipeline.prepare(invitation, { templateOverride: { id: style.template } });
});

export const showcaseViewport = async (templateId: ShowcaseTemplateId, language: Language) => {
  const result = await loadShowcase(templateId, language);
  return invitationViewport(result.ok ? result.value.context : undefined);
};
