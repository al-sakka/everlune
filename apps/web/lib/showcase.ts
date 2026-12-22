import 'server-only';
import { getSample } from '@everlune/fixtures';
import { cache } from 'react';
import { invitationViewport } from './metadata';
import { pipeline } from './pipeline';
import { showcaseStyle, type ShowcaseTemplateId } from './showcase-templates';

/**
 * The showcase couple. Its story opens with childhood photos and ends in wedding clothes.
 * Real CC0 photography (public/showcase-photos/CREDITS.md); replace with model-released or
 * customer photography by replacing those files.
 */
export const SHOWCASE_SAMPLE_ID = 'en-showcase';

/** Not gated by the preview flag: the showcase is public marketing content. */
export const loadShowcase = cache(async (styleId: ShowcaseTemplateId) => {
  const sample = getSample(SHOWCASE_SAMPLE_ID);
  if (!sample) throw new Error(`Showcase sample "${SHOWCASE_SAMPLE_ID}" is missing`);
  const style = showcaseStyle(styleId);
  const invitation = style.preset
    ? { ...sample.invitation, theme: { ...sample.invitation.theme, preset: style.preset } }
    : sample.invitation;
  return pipeline.prepare(invitation, { templateOverride: { id: style.template } });
});

export const showcaseViewport = async (templateId: ShowcaseTemplateId) => {
  const result = await loadShowcase(templateId);
  return invitationViewport(result.ok ? result.value.context : undefined);
};
