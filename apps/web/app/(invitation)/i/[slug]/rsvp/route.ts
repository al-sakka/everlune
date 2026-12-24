import { findPublishedRecord } from '@/lib/server/invitations';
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
  // Only the invitation page itself may send replies (no cross-site posting).
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (origin && host && new URL(origin).host !== host.split(',')[0]?.trim()) {
    return json(403, { ok: false, error: 'invalid' });
  }
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return json(415, { ok: false, error: 'invalid' });
  }
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) return json(413, { ok: false, error: 'invalid' });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return json(400, { ok: false, error: 'invalid' });
  }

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
    body,
    address: await clientAddress(),
    now: Date.now(),
  });
  return json(outcome.status, outcome.body);
}
