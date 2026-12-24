import 'server-only';
import { byteRange } from './byte-range';
import { getPlatform, usesCloudflare } from './platform';
import type { ObjectBucket, StoredObject } from './platform/types';

/*
 * The example photos (sample invitations, homepage showcase) are not in the repository: they
 * live in the Cloudflare KV namespace under `site/<path>` and are served at `/<path>` by the
 * route handlers in app/samples and app/showcase-photos. Template artwork (backgrounds and
 * previews) stays in public/templates.
 * Upload or download them with `node scripts/site-photos.mjs`.
 *
 * On the local stand-in (`next start`, tests) a photo missing from apps/web/.data is fetched
 * from the cloud once through Cloudflare's API and kept there, so local runs need the same
 * CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN as development, but no photos in the repo.
 */

const PREFIX = 'site/';
const NAMESPACE_TITLE = 'everlune-media';

const TYPES: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
  gif: 'image/gif',
  mp4: 'video/mp4',
};

/** Lowercase path segments of letters, digits, dashes and underscores, ending in a known type. */
const SAFE_PATH =
  /^(?:[a-z0-9][a-z0-9_-]*\/)*[a-z0-9][a-z0-9._-]*\.(?:jpe?g|png|webp|avif|gif|mp4)$/i;

const notFound = () => new Response('Not found', { status: 404 });

let namespaceId: Promise<string | undefined> | undefined;

const cloudApi = () => {
  const account = process.env['CLOUDFLARE_ACCOUNT_ID']?.trim();
  const token = process.env['CLOUDFLARE_API_TOKEN']?.trim();
  if (!account || !token) return undefined;
  return {
    base: `https://api.cloudflare.com/client/v4/accounts/${account}/storage/kv/namespaces`,
    headers: { Authorization: `Bearer ${token}` },
  };
};

/** Reads a photo straight from the cloud KV namespace (local stand-in only), retrying briefly. */
const fetchFromCloud = async (key: string): Promise<Uint8Array | undefined> => {
  const api = cloudApi();
  if (!api) return undefined;
  namespaceId ??= fetch(`${api.base}?per_page=100`, { headers: api.headers })
    .then((response) => response.json() as Promise<{ result?: { id: string; title: string }[] }>)
    .then((body) => body.result?.find((ns) => ns.title === NAMESPACE_TITLE)?.id)
    .catch(() => undefined);
  const id = await namespaceId;
  if (!id) {
    namespaceId = undefined;
    console.warn(`Site photos: could not find the "${NAMESPACE_TITLE}" KV namespace.`);
    return undefined;
  }
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const response = await fetch(`${api.base}/${id}/values/${encodeURIComponent(key)}`, {
      headers: api.headers,
      signal: AbortSignal.timeout(15_000),
    }).catch(() => undefined);
    if (response?.ok) return new Uint8Array(await response.arrayBuffer());
    if (response?.status === 404) return undefined;
    if (attempt === 3) {
      console.warn(
        `Site photos: could not fetch ${key} (${String(response?.status ?? 'network error')}).`,
      );
      return undefined;
    }
    await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
  }
  return undefined;
};

/** Cloud fetches in flight, so a burst of requests for one photo fetches and writes it once. */
const pending = new Map<string, Promise<boolean>>();

const cacheFromCloud = (media: ObjectBucket, key: string, type: string): Promise<boolean> => {
  let job = pending.get(key);
  if (!job) {
    job = fetchFromCloud(key)
      .then(async (bytes) => {
        if (!bytes) return false;
        await media.put(key, bytes, { httpMetadata: { contentType: type } });
        return true;
      })
      .finally(() => pending.delete(key));
    pending.set(key, job);
  }
  return job;
};

const read = async (media: ObjectBucket, key: string, type: string) => {
  const stored = await media.get(key);
  if (stored || usesCloudflare()) return stored;
  return (await cacheFromCloud(media, key, type)) ? media.get(key) : null;
};

const CACHE = 'public, max-age=31536000, immutable';

/**
 * A video answers byte ranges: Safari on iPhone asks for one before it plays anything, and
 * refuses a video served without them.
 */
const serveVideo = async (object: StoredObject, type: string, range: string | null) => {
  const bytes = new Uint8Array(await new Response(object.body).arrayBuffer());
  const size = bytes.byteLength;
  const wanted = byteRange(range, size);
  const common = { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Cache-Control': CACHE };
  if (wanted === 'unsatisfiable') {
    return new Response(null, {
      status: 416,
      headers: { ...common, 'Content-Range': `bytes */${String(size)}` },
    });
  }
  if (!wanted) {
    return new Response(bytes, { headers: { ...common, 'Content-Length': String(size) } });
  }
  const { start, end } = wanted;
  return new Response(bytes.slice(start, end + 1), {
    status: 206,
    headers: {
      ...common,
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${String(start)}-${String(end)}/${String(size)}`,
    },
  });
};

/**
 * Serves `/<path>` from `site/<path>`. File names never change, so they are cached for a year.
 */
export const serveSitePhoto = async (
  segments: readonly string[],
  request?: Request,
): Promise<Response> => {
  const path = segments.join('/');
  if (!SAFE_PATH.test(path)) return notFound();
  const type = TYPES[path.slice(path.lastIndexOf('.') + 1).toLowerCase()];
  if (!type) return notFound();
  const { media } = await getPlatform();
  const object: StoredObject | null = await read(media, `${PREFIX}${path}`, type);
  if (!object) return notFound();
  if (type.startsWith('video/')) {
    return serveVideo(object, type, request?.headers.get('range') ?? null);
  }
  return new Response(object.body, {
    headers: {
      'Content-Type': type,
      ...(object.size > 0 ? { 'Content-Length': String(object.size) } : {}),
      'Cache-Control': CACHE,
    },
  });
};
