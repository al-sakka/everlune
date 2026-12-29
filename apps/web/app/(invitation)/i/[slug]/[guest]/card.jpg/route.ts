import { findGuestInvitation } from '@/lib/server/guest-invitations';
import { getPlatform } from '@/lib/server/platform';

/** The photo with the guest's name, for the preview chats show beside their link. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; guest: string }> },
) {
  const { slug, guest: code } = await params;
  const { db, media } = await getPlatform();
  const guest = await findGuestInvitation(db, slug, code);
  const object = guest?.cardKey ? await media.get(guest.cardKey) : null;
  if (!object) return new Response('Not found', { status: 404 });
  return new Response(object.body, {
    headers: {
      'Content-Type': 'image/jpeg',
      ...(object.size > 0 ? { 'Content-Length': String(object.size) } : {}),
      // A day, not a year: the couple can remove a guest's invitation.
      'Cache-Control': 'public, max-age=86400',
      'X-Robots-Tag': 'noindex',
    },
  });
}
