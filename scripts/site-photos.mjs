#!/usr/bin/env node
/**
 * The site's own photos (sample invitations, homepage showcase, template previews) live in
 * Cloudflare Workers KV, not in the repository. They are stored under `site/<path>` in the
 * MEDIA_KV namespace and served at `/<path>` (apps/web/lib/server/site-photos.ts), so
 * `site/samples/hero-night.jpg` is `/samples/hero-night.jpg`.
 *
 * Usage:
 *   node scripts/site-photos.mjs upload <folder>   # every photo under <folder>, keyed by its path
 *   node scripts/site-photos.mjs pull [folder]      # download them all (default apps/web/.site-photos)
 *   node scripts/site-photos.mjs list
 *   node scripts/site-photos.mjs delete <path>...    # e.g. /showcase-photos/previews/old.mp4
 *
 * Give a changed photo a new file name: photos are served with a one-year immutable cache.
 * Reads CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN from the environment or apps/web/.env.local.
 */
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const envFile = join(root, 'apps/web/.env.local');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const NAMESPACE_TITLE = 'everlune-media';
const PREFIX = 'site/';
const TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
};

const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const token = process.env.CLOUDFLARE_API_TOKEN;
if (!account || !token) {
  console.error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (apps/web/.env.local).');
  process.exit(2);
}
const api = `https://api.cloudflare.com/client/v4/accounts/${account}/storage/kv/namespaces`;
const auth = { Authorization: `Bearer ${token}` };

const json = async (response) => {
  const body = await response.json();
  if (!body.success) throw new Error(body.errors?.map((e) => e.message).join('; ') || 'failed');
  return body;
};

const namespaceId = async () => {
  const { result } = await json(await fetch(`${api}?per_page=100`, { headers: auth }));
  const found = result.find((ns) => ns.title === NAMESPACE_TITLE);
  if (!found) throw new Error(`No KV namespace titled "${NAMESPACE_TITLE}"`);
  return found.id;
};

const listKeys = async (ns) => {
  const keys = [];
  let cursor = '';
  do {
    const url = `${api}/${ns}/keys?prefix=${PREFIX}&limit=1000${cursor ? `&cursor=${cursor}` : ''}`;
    const body = await json(await fetch(url, { headers: auth }));
    keys.push(...body.result);
    cursor = body.result_info?.cursor ?? '';
  } while (cursor);
  return keys;
};

const walk = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return walk(path);
      return TYPES[extname(entry.name).toLowerCase()] ? [path] : [];
    }),
  );
  return nested.flat();
};

const upload = async (folder) => {
  if (!folder) throw new Error('Usage: upload <folder>');
  const ns = await namespaceId();
  const files = await walk(folder);
  const pairs = await Promise.all(
    files.map(async (file) => {
      const bytes = await readFile(file);
      const path = relative(folder, file).split(sep).join('/');
      return {
        key: `${PREFIX}${path}`,
        value: bytes.toString('base64'),
        base64: true,
        metadata: { contentType: TYPES[extname(file).toLowerCase()], size: bytes.byteLength },
      };
    }),
  );
  // The bulk endpoint takes up to 10,000 pairs and 100 MB per request.
  for (let i = 0; i < pairs.length; i += 100) {
    await json(
      await fetch(`${api}/${ns}/bulk`, {
        method: 'PUT',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify(pairs.slice(i, i + 100)),
      }),
    );
  }
  for (const pair of pairs) console.log(`uploaded  /${pair.key.slice(PREFIX.length)}`);
  console.log(`${pairs.length} photos uploaded to KV "${NAMESPACE_TITLE}".`);
};

const pull = async (folder = join(root, 'apps/web/.site-photos')) => {
  const ns = await namespaceId();
  for (const { name } of await listKeys(ns)) {
    const response = await fetch(`${api}/${ns}/values/${encodeURIComponent(name)}`, {
      headers: auth,
    });
    if (!response.ok) throw new Error(`${name}: ${response.status}`);
    const out = join(folder, name.slice(PREFIX.length));
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, new Uint8Array(await response.arrayBuffer()));
    console.log(`pulled  ${relative(root, out)}`);
  }
};

const list = async () => {
  const keys = await listKeys(await namespaceId());
  for (const { name, metadata } of keys) {
    console.log(`/${name.slice(PREFIX.length)}  ${metadata?.size ?? '?'} bytes`);
  }
  console.log(`${keys.length} site photos.`);
};

/** Removes photos no page uses any more, by their site path. */
const remove = async (...paths) => {
  if (paths.length === 0) throw new Error('Usage: delete <path>...');
  const ns = await namespaceId();
  const keys = paths.map((path) => `${PREFIX}${path.replace(/^\//, '')}`);
  const existing = new Set((await listKeys(ns)).map(({ name }) => name));
  const missing = keys.filter((key) => !existing.has(key));
  if (missing.length > 0) throw new Error(`Not found: ${missing.join(', ')}`);
  await json(
    await fetch(`${api}/${ns}/bulk/delete`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: JSON.stringify(keys),
    }),
  );
  for (const key of keys) console.log(`deleted  /${key.slice(PREFIX.length)}`);
};

const [command, ...args] = process.argv.slice(2);
const commands = { upload, pull, list, delete: remove };
if (!commands[command]) {
  console.error(
    'Usage: node scripts/site-photos.mjs upload <folder> | pull [folder] | list | delete <path>...',
  );
  process.exit(2);
}
await commands[command](...args);
