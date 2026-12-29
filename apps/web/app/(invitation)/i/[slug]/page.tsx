import type { Metadata, Viewport } from 'next';
import { InvitationPage } from '@/components/InvitationPage';
import { invitationMetadata, invitationViewport, unavailableMetadata } from '@/lib/metadata';
import { staticInvitationSlugs } from '@/lib/invitation-source';
import { loadInvitation } from '@/lib/pipeline';

interface PageProps {
  params: Promise<{ slug: string }>;
}

/** Known invitations are pre-rendered to static HTML; others render on demand. */
export const generateStaticParams = () => staticInvitationSlugs().map((slug) => ({ slug }));

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const result = await loadInvitation((await params).slug);
  return result.ok ? invitationMetadata(result.value.context) : unavailableMetadata;
}

export async function generateViewport({ params }: PageProps): Promise<Viewport> {
  const result = await loadInvitation((await params).slug);
  return invitationViewport(result.ok ? result.value.context : undefined);
}

export default async function Page({ params }: PageProps) {
  return <InvitationPage slug={(await params).slug} />;
}
