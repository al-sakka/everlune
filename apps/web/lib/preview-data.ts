import 'server-only';
import { getSample, SAMPLES } from '@everlune/fixtures';
import { templateRegistry } from '@everlune/invitation-templates';
import { cache } from 'react';
import { pipeline } from './pipeline';
import { previewEnabled } from './preview';

/** Applies preview overrides to a sample. Pure data transformation; the engine is untouched. */
const withPreset = (invitation: object, preset: string | undefined) => {
  if (preset === undefined) return invitation;
  const theme =
    'theme' in invitation && typeof invitation.theme === 'object' ? invitation.theme : {};
  return { ...invitation, theme: { ...theme, preset } };
};

export const loadPreview = cache(async (templateId: string, sampleId: string, preset?: string) => {
  const sample = previewEnabled ? getSample(sampleId) : undefined;
  if (!sample) return undefined;
  return pipeline.prepare(withPreset(sample.invitation, preset), {
    templateOverride: { id: templateId },
  });
});

export const previewParams = () =>
  previewEnabled
    ? templateRegistry
        .list()
        .flatMap((template) =>
          SAMPLES.map((sample) => ({ template: template.id, sample: sample.id })),
        )
    : [];

export const previewPresetParams = () =>
  previewEnabled
    ? templateRegistry.list().flatMap((template) =>
        template.presets.flatMap((preset) =>
          SAMPLES.map((sample) => ({
            template: template.id,
            sample: sample.id,
            preset: preset.id,
          })),
        ),
      )
    : [];
