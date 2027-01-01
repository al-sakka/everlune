import 'server-only';
import { validateInvitation } from '@everlune/invitation-core';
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
import type { Words } from '@/lib/language';
import { allow } from './auth';
import { randomId } from './crypto';
import { imageInfo } from './image-info';
import {
  addMedia,
  changeInvitation,
  getInvitation,
  listMedia,
  getMedia,
  type MediaRecord,
  removeUnusedMedia,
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
  | { readonly status: 'failed'; readonly message: Words };

type PortraitOutcome =
  | { readonly status: 'ready'; readonly portrait: DraftPortrait }
  | { readonly status: 'failed'; readonly message: Words };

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

/** Whether this draft has all a childhood portrait needs. */
export const wantsPortrait = (draft: Draft): boolean =>
  Boolean(draft.childhood.bride && draft.childhood.groom && draft.childhood.consent);

/** Paints the couple from the childhood photos `source` (portraitSource). */
const paintPortrait = async (
  platform: { readonly db: SqlDatabase; readonly media: ObjectBucket },
  invitationId: string,
  source: string,
  uploads: ReadonlyMap<string, MediaRecord>,
): Promise<PortraitOutcome> => {
  const [bride = '', groom = ''] = source.split('|');
  const config = workersAiFromEnv();
  if (!config) {
    console.error('[everlune] portrait skipped: Workers AI is not configured');
    return {
      status: 'failed',
      message: { en: 'Portraits are not available right now.', ar: 'إنشاء الصور غير متاح حاليًا.' },
    };
  }
  if (uploads.get(bride)?.private !== true || uploads.get(groom)?.private !== true) {
    return {
      status: 'failed',
      message: {
        en: 'Please upload both childhood photos again.',
        ar: 'أعد رفع صورتَي الطفولة.',
      },
    };
  }
  const { db, media } = platform;
  if (!(await allow(db, `portrait:${invitationId}`, DAILY_LIMIT, DAY, Date.now()))) {
    return {
      status: 'failed',
      message: {
        en: 'We have tried several times today. Please try again tomorrow.',
        ar: 'بلغنا الحد اليومي للمحاولات. يمكنك المحاولة مجددًا غدًا.',
      },
    };
  }

  const [first, second] = await Promise.all(
    [bride, groom].map(async (key) => {
      const bytes = await readAll(media, key);
      return bytes && toReference(bytes);
    }),
  );
  if (!first || !second) {
    return {
      status: 'failed',
      message: {
        en: 'Please upload both childhood photos again.',
        ar: 'أعد رفع صورتَي الطفولة.',
      },
    };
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
    };
  } catch (error) {
    console.error(
      '[everlune] portrait failed',
      invitationId,
      error instanceof Error ? error.message : error,
    );
    return {
      status: 'failed',
      message: {
        en: 'We could not create your portrait just now. Please try again.',
        ar: 'تعذّر إنشاء الصورة الآن. حاول مجددًا.',
      },
    };
  }
};

/** Longer than a portrait takes: one painter at a time, even if the couple publishes again. */
const PAINTING_MS = 90 * 1000;

/**
 * Adds the portrait to the published invitation, if it still waits for one of the same photos, and
 * to the draft, if those are still the photos in it. Whether the live invitation now has it.
 */
const joinPortrait = async (
  db: SqlDatabase,
  id: string,
  portrait: DraftPortrait,
): Promise<boolean> => {
  let live = false;
  await changeInvitation(
    db,
    id,
    ({ draft, published }) => {
      live = false;
      const { childhood } = draft;
      const awaited = childhood.awaited === portrait.source;
      const current = portraitSource(draft) === portrait.source;
      if (!childhood.consent || !(awaited || current)) return null;
      if (current) childhood.portrait = portrait;
      if (!awaited) return { draft };
      delete childhood.awaited;
      const document = validateInvitation(published);
      const next = document.ok ? withPortrait(document.value, portrait) : null;
      if (!next) return { draft };
      live = true;
      return { draft, published: next };
    },
    Date.now(),
  );
  return live;
};

/** Joins a portrait of the photos `source` that is in the draft already, if there is one. */
export const joinFinishedPortrait = async (
  db: SqlDatabase,
  id: string,
  source: string,
): Promise<DraftPortrait | undefined> => {
  const { portrait } = readDraft((await getInvitation(db, id))?.draft).childhood;
  if (portrait?.source !== source || (await getMedia(db, portrait.key))?.private !== false) {
    return undefined;
  }
  return (await joinPortrait(db, id, portrait)) ? portrait : undefined;
};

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
    const draft = readDraft(record.draft);
    // The photos it was published with: the draft may hold others by now.
    const { awaited, consent } = draft.childhood;
    if (awaited === undefined) {
      const portrait = currentPortrait(draft);
      return { result: portrait ? { status: 'ready', portrait } : { status: 'none' } };
    }
    if (!consent) return { result: { status: 'none' } };
    const finished = await joinFinishedPortrait(db, id, awaited);
    if (finished) return { result: { status: 'ready', portrait: finished }, slug: record.slug };
    const outcome = await paintPortrait(
      platform,
      id,
      awaited,
      new Map(uploads.map((item) => [item.key, item])),
    );
    if (outcome.status !== 'ready') return { result: outcome };
    // The couple may have edited or published again while it was being made.
    if (await joinPortrait(db, id, outcome.portrait)) {
      return { result: outcome, slug: record.slug };
    }
    // Not wanted any more, or the draft keeps it for later. Public, so it is not left behind.
    await removeUnusedMedia(platform, id, [outcome.portrait.key]);
    return { result: { status: 'none' } };
  } finally {
    await db.prepare('DELETE FROM rate_limits WHERE key = ?').bind(lock).run();
  }
};
