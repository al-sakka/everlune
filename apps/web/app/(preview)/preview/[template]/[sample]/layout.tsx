import type { ReactNode } from 'react';
import { InvitationDocument } from '@/components/InvitationDocument';
import { loadPreview } from '@/lib/preview-data';

export default async function PreviewLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ template: string; sample: string }>;
}) {
  const { template, sample } = await params;
  const result = await loadPreview(template, sample);
  return (
    <InvitationDocument context={result?.ok ? result.value.context : undefined}>
      {children}
    </InvitationDocument>
  );
}
