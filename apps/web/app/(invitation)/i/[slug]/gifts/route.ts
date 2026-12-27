import { validateInvitation } from '@everlune/invitation-core';
import { giftAiFromEnv, suggestGifts } from '@/lib/ai/gift-ideas';
import { reportInvitationError } from '@/lib/pipeline';
import { giftList } from '@/lib/server/gift-endpoint';
import { findPublishedRecord } from '@/lib/server/invitations';
import { readJsonPost } from '@/lib/server/json-post';
import { getPlatform } from '@/lib/server/platform';
import { clientAddress } from '@/lib/server/request';

/** Two choices and up to twenty short names. */
const MAX_BODY_BYTES = 8 * 1024;

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** Gift ideas for a guest, written by AI (see lib/server/gift-endpoint.ts). */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const post = await readJsonPost(request, MAX_BODY_BYTES);
  if (!post.ok) return json(post.status, { ok: false, error: 'invalid' });

  const { slug } = await params;
  const { db } = await getPlatform();
  let published;
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 64) {
    const record = await findPublishedRecord(db, slug);
    if (record) {
      const validated = validateInvitation(record.document);
      if (validated.ok) published = { id: record.id, invitation: validated.value };
      else reportInvitationError(validated.error, { slug, route: 'gifts' });
    }
  }
  const config = giftAiFromEnv();
  const outcome = await giftList({
    db,
    published,
    body: post.body,
    address: await clientAddress(),
    now: Date.now(),
    suggest: config && ((gift) => suggestGifts(gift, config)),
  });
  return json(outcome.status, outcome.body);
}
