import 'server-only';
import {
  generateChildhoodPortrait,
  PortraitError,
  REFERENCE_MAX_SIDE,
  type ReferencePhoto,
  workersAiFromEnv,
} from '@/lib/ai/childhood-portrait';
import type { Draft, DraftPortrait } from '@/lib/editor/draft';
import { portraitSource } from '@/lib/editor/draft';
import { allow } from './auth';
import { randomId } from './crypto';
import { imageInfo } from './image-info';
import { addMedia, type MediaRecord } from './invitations';
import type { ObjectBucket, SqlDatabase } from './platform/types';

/*
 * The couple as children: generated when the invitation is published, from the two private
 * childhood photos, and stored as a public photo that opens the story. A portrait is reused
 * for as long as the same two photos are in the draft, so publishing again costs nothing.
 */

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
      message: 'We have tried several times today. Please publish again tomorrow.',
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
      message: 'We could not create your portrait just now. Publish again to retry.',
    };
  }
};
