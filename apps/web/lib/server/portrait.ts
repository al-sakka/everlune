import 'server-only';
import {
  generateChildhoodPortrait,
  PortraitError,
  REFERENCE_MAX_SIDE,
  type ReferencePhoto,
  workersAiFromEnv,
} from '@/lib/ai/childhood-portrait';
import {
  currentPortrait,
  type Draft,
  type DraftPortrait,
  portraitSource,
  readDraft,
} from '@/lib/editor/draft';
import { withPortrait } from '@/lib/editor/to-invitation';
import { allow } from './auth';
import { randomId } from './crypto';
import { imageInfo } from './image-info';
import {
  addMedia,
  addToPublished,
  getInvitation,
  listMedia,
  type MediaRecord,
  saveDraft,
} from './invitations';
import type { ObjectBucket, SqlDatabase } from './platform/types';

/*
 * The couple as children: generated once the invitation is live, from the two private
 * childhood photos, and stored as a public photo that opens the story. A portrait is reused
 * for as long as the same two photos are in the draft, so publishing again costs nothing.
 */

/** The portrait of a published invitation, as the editor shows it. */
export type PortraitResult =
  | { readonly status: 'none' }
  /** Being painted: it joins the published invitation by itself. */
  | { readonly status: 'pending' }
  | { readonly status: 'ready'; readonly portrait: DraftPortrait }
  | { readonly status: 'failed'; readonly message: string };

export type PortraitOutcome =
  | { readonly status: 'none' }
  | { readonly status: 'ready'; readonly portrait: DraftPortrait; readonly created: boolean }
  | { readonly status: 'failed'; readonly message: string };

/** Generations per invitation per day: protects the Workers AI quota from repeated retries. */
const DAILY_LIMIT = 4;
const DAY = 24 * 60 * 60 * 1000;

const readAll = async (bucket: ObjectBucket, key: string): Promise<Uint8Array | undefined> => {
  const object = await bucket.get(key);
  if (!object) return undefined;
  return new Uint8Array(await new Response(object.body).arrayBuffer());
};

/**
 * FLUX.2 on Workers AI takes JPEG or PNG references under 512×512. The editor uploads
 * childhood photos that way; older uploads are converted here when sharp is available (Node).
 */
const toReference = async (bytes: Uint8Array): Promise<ReferencePhoto | undefined> => {
  const info = imageInfo(bytes);
  if (!info) return undefined;
  const fits = Math.max(info.width, info.height) <= REFERENCE_MAX_SIDE;
  if (fits && info.type !== 'image/webp') return { bytes, type: info.type };
  try {
    const { default: sharp } = await import('sharp');
    const jpeg = await sharp(bytes)
      .resize(REFERENCE_MAX_SIDE, REFERENCE_MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 90 })
      .toBuffer();
    return { bytes: new Uint8Array(jpeg), type: 'image/jpeg' };
  } catch {
    return undefined;
  }
};

/** Whether publishing this draft will create (or reuse) a childhood portrait. */
export const wantsPortrait = (draft: Draft): boolean =>
  Boolean(draft.childhood.bride && draft.childhood.groom && draft.childhood.consent);

export const ensurePortrait = async (
  platform: { readonly db: SqlDatabase; readonly media: ObjectBucket },
  invitationId: string,
  draft: Draft,
  uploads: ReadonlyMap<string, MediaRecord>,
): Promise<PortraitOutcome> => {
  const { bride, groom } = draft.childhood;
  if (!wantsPortrait(draft) || !bride || !groom) return { status: 'none' };
  const source = portraitSource(draft);
  const existing = draft.childhood.portrait;
  if (existing?.source === source && uploads.get(existing.key)?.private === false) {
    return { status: 'ready', portrait: existing, created: false };
  }

  const config = workersAiFromEnv();
  if (!config) {
    console.error('[everlune] portrait skipped: Workers AI is not configured');
    return { status: 'failed', message: 'Portraits are not available right now.' };
  }
  if (uploads.get(bride.key)?.private !== true || uploads.get(groom.key)?.private !== true) {
    return { status: 'failed', message: 'Please upload both childhood photos again.' };
  }
  const { db, media } = platform;
  if (!(await allow(db, `portrait:${invitationId}`, DAILY_LIMIT, DAY, Date.now()))) {
    return {
      status: 'failed',
      message: 'We have tried several times today. Please try again tomorrow.',
    };
  }

  const [first, second] = await Promise.all(
    [bride.key, groom.key].map(async (key) => {
      const bytes = await readAll(media, key);
      return bytes && toReference(bytes);
    }),
  );
  if (!first || !second) {
    return { status: 'failed', message: 'Please upload both childhood photos again.' };
  }

  try {
    const image = await generateChildhoodPortrait({ first, second }, config);
    const info = imageInfo(image.bytes);
    if (!info) throw new PortraitError('Workers AI returned an image we cannot read.');
    const key = `inv/${invitationId}/${randomId(20)}.${info.extension}`;
    await media.put(key, image.bytes, { httpMetadata: { contentType: info.type } });
    await addMedia(db, {
      key,
      invitationId,
      contentType: info.type,
      width: info.width,
      height: info.height,
      private: false,
      bytes: image.bytes.byteLength,
      now: Date.now(),
    });
    return {
      status: 'ready',
      portrait: { key, width: info.width, height: info.height, source },
      created: true,
    };
  } catch (error) {
    console.error(
      '[everlune] portrait failed',
      invitationId,
      error instanceof Error ? error.message : error,
    );
    return {
      status: 'failed',
      message: 'We could not create your portrait just now. Please try again.',
    };
  }
};

/** Longer than a portrait takes: one painter at a time, even if the couple publishes again. */
const PAINTING_MS = 90 * 1000;

/** Paints the portrait of a published invitation that lacks one, and adds it there. */
export const paintPublished = async (
  platform: { readonly db: SqlDatabase; readonly media: ObjectBucket },
  id: string,
  now: number,
): Promise<{ readonly result: PortraitResult; readonly slug?: string }> => {
  const { db } = platform;
  const lock = `portrait-painting:${id}`;
  if (!(await allow(db, lock, 1, PAINTING_MS, now))) return { result: { status: 'pending' } };
  try {
    const [record, uploads] = await Promise.all([getInvitation(db, id), listMedia(db, id)]);
    if (!record?.publishedAt || !record.slug) return { result: { status: 'none' } };
    const outcome = await ensurePortrait(
      platform,
      id,
      readDraft(record.draft),
      new Map(uploads.map((item) => [item.key, item])),
    );
    if (outcome.status !== 'ready') return { result: outcome };
    // Read again: the couple may have changed things while the portrait was being made.
    const draft = readDraft((await getInvitation(db, id))?.draft ?? record.draft);
    draft.childhood.portrait = outcome.portrait;
    const waited = draft.childhood.awaited !== undefined;
    delete draft.childhood.awaited;
    if (!currentPortrait(draft)) return { result: { status: 'none' } };
    if (outcome.created || waited) await saveDraft(db, id, draft, Date.now());
    await addToPublished(db, id, (document) => withPortrait(document, outcome.portrait));
    return { result: { status: 'ready', portrait: outcome.portrait }, slug: record.slug };
  } finally {
    await db.prepare('DELETE FROM rate_limits WHERE key = ?').bind(lock).run();
  }
};
