import type { ReactNode } from 'react';
import { InvitationDocument } from '@/components/InvitationDocument';
import { loadInvitation } from '@/lib/pipeline';

export default async function InvitationLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await loadInvitation(slug);
  return (
    <InvitationDocument context={result.ok ? result.value.context : undefined}>
      {children}
    </InvitationDocument>
  );
}
