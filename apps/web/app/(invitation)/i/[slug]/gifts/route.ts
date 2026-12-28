import { type GiftLists, validateInvitation } from '@everlune/invitation-core';
import { after } from 'next/server';
import { giftAiFromEnv, suggestGifts } from '@/lib/ai/gift-ideas';
import { reportInvitationError } from '@/lib/pipeline';
import { giftList } from '@/lib/server/gift-endpoint';
import { type Published, readGiftLists, writeGiftLists } from '@/lib/server/gift-lists';
import { findPublishedRecord } from '@/lib/server/invitations';
import { readJsonPost } from '@/lib/server/json-post';
import { getPlatform } from '@/lib/server/platform';
import type { SqlDatabase } from '@/lib/server/platform/types';
import { clientAddress } from '@/lib/server/request';

interface Context {
  readonly params: Promise<{ slug: string }>;
}

/** Two choices and up to twenty short names. */
const MAX_BODY_BYTES = 8 * 1024;

const json = (status: number, body: unknown) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

const publishedAt = async (db: SqlDatabase, slug: string): Promise<Published | undefined> => {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 64) return undefined;
  const record = await findPublishedRecord(db, slug);
  if (!record) return undefined;
  const validated = validateInvitation(record.document);
  if (validated.ok) return { id: record.id, invitation: validated.value };
  reportInvitationError(validated.error, { slug, route: 'gifts' });
  return undefined;
};

/**
 * Every gift idea written so far, by who it is for and its size (lib/server/gift-lists.ts). Only
 * reads: any site can cause a GET, so it must not cost AI.
 */
export async function GET(_request: Request, { params }: Context) {
  const { slug } = await params;
  const { db } = await getPlatform();
  const published = await publishedAt(db, slug);
  if (!published?.invitation.gifts) return json(404, {} satisfies GiftLists);
  return json(200, (await readGiftLists(db, published)).lists);
}

/**
 * One list on request, for answers whose list is not written yet (lib/server/gift-endpoint.ts).
 * The missing lists are then written for the next guests: the request came from our own page and
 * was within the guest's limits.
 */
export async function POST(request: Request, { params }: Context) {
  const post = await readJsonPost(request, MAX_BODY_BYTES);
  if (!post.ok) return json(post.status, { ok: false, error: 'invalid' });

  const { slug } = await params;
  const { db } = await getPlatform();
  const config = giftAiFromEnv();
  const published = await publishedAt(db, slug);
  const outcome = await giftList({
    db,
    published,
    body: post.body,
    address: await clientAddress(),
    now: Date.now(),
    suggest: config && ((gift) => suggestGifts(gift, config)),
  });
  if (outcome.body.ok && published && config) {
    after(() => writeGiftLists(db, published, (gift) => suggestGifts(gift, config), Date.now()));
  }
  return json(outcome.status, outcome.body);
}
