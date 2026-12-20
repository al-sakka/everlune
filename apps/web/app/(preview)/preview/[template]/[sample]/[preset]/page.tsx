import type { Metadata, Viewport } from 'next';
import { PreviewPage } from '@/components/PreviewPage';
import { invitationMetadata, invitationViewport, unavailableMetadata } from '@/lib/metadata';
import { loadPreview, previewPresetParams } from '@/lib/preview-data';

interface Props {
  params: Promise<{ template: string; sample: string; preset: string }>;
}

export const dynamicParams = false;
export const generateStaticParams = previewPresetParams;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { template, sample, preset } = await params;
  const result = await loadPreview(template, sample, preset);
  return result?.ok ? invitationMetadata(result.value.context) : unavailableMetadata;
}

export async function generateViewport({ params }: Props): Promise<Viewport> {
  const { template, sample, preset } = await params;
  const result = await loadPreview(template, sample, preset);
  return invitationViewport(result?.ok ? result.value.context : undefined);
}

export default async function Page({ params }: Props) {
  const { template, sample, preset } = await params;
  return <PreviewPage template={template} sample={sample} preset={preset} />;
}
