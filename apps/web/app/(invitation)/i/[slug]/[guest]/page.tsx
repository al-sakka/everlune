import type { Metadata, Viewport } from 'next';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { GuestSeal } from '@/components/GuestSeal';
import { InvitationPage } from '@/components/InvitationPage';
import { WIDE_CARD } from '@/lib/invite/card';
import { guestMetadata, invitationViewport, unavailableMetadata } from '@/lib/metadata';
import { loadInvitation } from '@/lib/pipeline';
import { cardSource, findGuestInvitation } from '@/lib/server/guest-invitations';
import { getPlatform } from '@/lib/server/platform';

interface PageProps {
  params: Promise<{ slug: string; guest: string }>;
}

/** Read on every visit: a removed guest's link stops being theirs at once. */
export const dynamic = 'force-dynamic';

const findGuest = cache(async (slug: string, code: string) =>
  findGuestInvitation((await getPlatform()).db, slug, code),
);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, guest: code } = await params;
  const [result, guest] = await Promise.all([loadInvitation(slug), findGuest(slug, code)]);
  if (!result.ok || !guest) return unavailableMetadata;
  const { context } = result.value;
  // A photo drawn before the couple's last changes would tell chats the wrong place or time.
  const current =
    guest.cardKey !== null && guest.cardStamp === (await cardSource(context, guest.ink)).stamp;
  return guestMetadata(context, {
    name: guest.name,
    ...(current
      ? {
          image: {
            url: `/i/${slug}/${code}/card.jpg?v=${guest.cardStamp}`,
            ...WIDE_CARD,
          },
        }
      : {}),
  });
}

export async function generateViewport({ params }: PageProps): Promise<Viewport> {
  const result = await loadInvitation((await params).slug);
  return invitationViewport(result.ok ? result.value.context : undefined);
}

/** A guest's own invitation: greeted by name, and signed by the couple. */
export default async function Page({ params }: PageProps) {
  const { slug, guest: code } = await params;
  const guest = await findGuest(slug, code);
  // Removed by the couple, or never signed: the invitation itself is still there for them.
  if (!guest) redirect(`/i/${slug}`);
  return (
    <InvitationPage
      slug={slug}
      guest={guest}
      seal={(context) => <GuestSeal context={context} guest={guest} />}
    />
  );
}
