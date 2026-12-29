import { NextResponse } from 'next/server';
import { type CardSaved, WIDE_CARD } from '@/lib/invite/card';
import { loadInvitation } from '@/lib/pipeline';
import { allow } from '@/lib/server/auth';
import { cardSource, getInk, saveCard } from '@/lib/server/guest-invitations';
import { imageInfo } from '@/lib/server/image-info';
import { getPlatform } from '@/lib/server/platform';
import { isSameOrigin, publishedSlug } from '@/lib/server/request';

/**
 * Stores a guest's photo for link previews, drawn in the couple's browser. An endpoint rather than
 * a server action: those wait for each other, and the next guest must not wait for an upload.
 *
 * Query: `invitation` (id), `guest` (code), `stamp` (what it was drawn from). Body: the JPEG.
 */

const MAX_BYTES = 900 * 1024;
const DAY_MS = 24 * 60 * 60 * 1000;
const PER_DAY = 400;
/** The store allows 1,000 writes a day for the whole site; the rest is for couples' own photos. */
const SITE_PER_DAY = 600;

const answer = (body: CardSaved, status = 200) => NextResponse.json(body, { status });

export async function PUT(request: Request) {
  if (!isSameOrigin(request)) return answer({ result: 'refused' }, 403);
  if (Number(request.headers.get('content-length') ?? 0) > MAX_BYTES) {
    return answer({ result: 'refused' }, 413);
  }
  const query = new URL(request.url).searchParams;
  const invitationId = query.get('invitation') ?? '';
  const code = query.get('guest') ?? '';
  const stamp = query.get('stamp') ?? '';

  const slug = await publishedSlug(invitationId);
  if (!slug) return answer({ result: 'refused' }, 403);
  const platform = await getPlatform();
  const [loaded, ink] = await Promise.all([
    loadInvitation(slug),
    getInk(platform.db, invitationId),
  ]);
  if (!loaded.ok) return answer({ result: 'refused' }, 500);
  // Drawn on a page opened before the invitation or the signature changed.
  const source = await cardSource(loaded.value.context, ink);
  if (stamp !== source.stamp) return answer({ result: 'outdated', source });

  const bytes = new Uint8Array(await request.arrayBuffer());
  const info = imageInfo(bytes);
  if (
    bytes.byteLength > MAX_BYTES ||
    info?.type !== 'image/jpeg' ||
    info.width !== WIDE_CARD.width ||
    info.height !== WIDE_CARD.height
  ) {
    return answer({ result: 'refused' }, 415);
  }
  const now = Date.now();
  if (
    !(await allow(platform.db, `guest-card:${invitationId}`, PER_DAY, DAY_MS, now)) ||
    !(await allow(platform.db, 'guest-card', SITE_PER_DAY, DAY_MS, now))
  ) {
    return answer({ result: 'full' }, 429);
  }
  // Refused when the guest was removed, or renamed, while their photo was on its way.
  const saved = await saveCard(platform, { invitationId, code, stamp, bytes });
  return answer({ result: saved ? 'saved' : 'refused' });
}
