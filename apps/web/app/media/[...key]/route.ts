import { getMedia } from '@/lib/server/invitations';
import { getPlatform } from '@/lib/server/platform';
import { editableInvitation } from '@/lib/server/request';

/**
 * Serves uploaded photos. Keys are random and never reused, so public photos are cached
 * for a year. Private photos (childhood photos for the AI portrait) are served only to the
 * invitation's editor and never cached.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const key = (await params).key.join('/');
  if (!/^inv\/[a-z0-9]+\/[a-z0-9]+\.(?:jpg|png|webp)$/.test(key)) {
    return new Response('Not found', { status: 404 });
  }
  const { db, media } = await getPlatform();
  const record = await getMedia(db, key);
  if (!record) return new Response('Not found', { status: 404 });
  if (record.private && !(await editableInvitation(record.invitationId))) {
    return new Response('Not found', { status: 404 });
  }
  const object = await media.get(key);
  if (!object) return new Response('Not found', { status: 404 });
  return new Response(object.body, {
    headers: {
      'Content-Type': record.contentType,
      ...(object.size > 0 ? { 'Content-Length': String(object.size) } : {}),
      'Cache-Control': record.private ? 'private, no-store' : 'public, max-age=31536000, immutable',
    },
  });
}
