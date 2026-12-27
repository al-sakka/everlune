import { isNotFoundError } from '@everlune/invitation-core';
import { InvitationView } from '@everlune/invitation-react';
import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { hasFooter, InvitationFooter } from '@/components/InvitationFooter';
import { invitationMetadata, invitationViewport, unavailableMetadata } from '@/lib/metadata';
import { staticInvitationSlugs } from '@/lib/invitation-source';
import { loadInvitation, reportInvitationError } from '@/lib/pipeline';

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

export default async function InvitationPage({ params }: PageProps) {
  const { slug } = await params;
  const result = await loadInvitation(slug);
  if (!result.ok) {
    if (isNotFoundError(result.error)) notFound();
    reportInvitationError(result.error, { slug });
    // Rendered by error.tsx with generic copy; details stay in server logs.
    throw new Error('Invitation unavailable');
  }
  const { context, template } = result.value;
  return (
    <InvitationView
      context={context}
      template={template}
      footer={hasFooter(context) ? <InvitationFooter context={context} /> : null}
    />
  );
}
