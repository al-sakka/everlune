import { findPublishedRecord } from '@/lib/server/invitations';
import { readJsonPost } from '@/lib/server/json-post';
import { getPlatform } from '@/lib/server/platform';
import { clientAddress } from '@/lib/server/request';
import { receiveReply, replySettingsOf } from '@/lib/server/rsvp-endpoint';
import { pipeline, reportInvitationError } from '@/lib/pipeline';

/** A reply is a few hundred bytes; anything far bigger is not one. */
const MAX_BODY_BYTES = 8 * 1024;

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

/** A guest's reply from the invitation's RSVP form (see lib/server/rsvp-endpoint.ts). */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const post = await readJsonPost(request, MAX_BODY_BYTES);
  if (!post.ok) return json(post.status, { ok: false, error: 'invalid' });

  const { slug } = await params;
  const { db } = await getPlatform();
  let settings;
  if (/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) && slug.length <= 64) {
    const published = await findPublishedRecord(db, slug);
    if (published) {
      const prepared = pipeline.prepareContext(published.document);
      if (prepared.ok) settings = replySettingsOf(published.id, prepared.value.context);
      else reportInvitationError(prepared.error, { slug, route: 'rsvp' });
    }
  }
  const outcome = await receiveReply({
    db,
    settings,
    body: post.body,
    address: await clientAddress(),
    now: Date.now(),
  });
  return json(outcome.status, outcome.body);
}
