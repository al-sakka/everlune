import { SAMPLES } from '@everlune/fixtures';
import { templateRegistry } from '@everlune/invitation-templates';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PreviewStudio } from '@/components/PreviewStudio';
import { previewEnabled } from '@/lib/preview';

export const metadata: Metadata = {
  title: 'Scroll-world studio',
  robots: { index: false, follow: false },
};

/**
 * Developer studio for scroll-world templates: switch template, sample, language and device
 * frame, scrub the full experience and inspect scenes, compositions and layers live.
 */
export default function StudioPage() {
  if (!previewEnabled) notFound();
  return (
    <PreviewStudio
      templates={templateRegistry.list().map((t) => ({ id: t.id, name: t.name.en }))}
      samples={SAMPLES.map((s) => ({
        id: s.id,
        label: s.label,
        locale: s.invitation.locale,
      }))}
    />
  );
}
