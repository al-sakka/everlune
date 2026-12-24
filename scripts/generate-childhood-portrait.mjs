#!/usr/bin/env node
/**
 * Generates the story's opening photograph (the couple as children, side by side) from each
 * partner's childhood photo, with FLUX.2 on Cloudflare Workers AI (apps/web/lib/ai).
 *
 * Usage:
 *   node scripts/generate-childhood-portrait.mjs \
 *     --first  path/to/partner1-as-a-child.jpg \
 *     --second path/to/partner2-as-a-child.jpg \
 *     --out    apps/web/.site-photos/showcase-photos/childhood-together-seed7.webp \
 *     [--seed 7]
 *
 * Give every generated image a new file name: photos are served with a one-year cache, so a
 * replacement written over an old name keeps showing the old picture to returning visitors.
 *
 * Reads CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (and optionally EVERLUNE_AI_IMAGE_MODEL)
 * from the environment or apps/web/.env.local. Prints the image entry for the invitation's
 * `story.data.childhood`.
 */
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import ts from 'typescript';

const root = fileURLToPath(new URL('..', import.meta.url));

/** The app's generator module, compiled on the fly (it is dependency-free TypeScript). */
const loadGenerator = async () => {
  const source = await readFile(join(root, 'apps/web/lib/ai/childhood-portrait.ts'), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const dir = await mkdtemp(join(tmpdir(), 'everlune-ai-'));
  const file = join(dir, 'childhood-portrait.mjs');
  await writeFile(file, outputText);
  try {
    return await import(pathToFileURL(file).href);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};
const { generateChildhoodPortrait, REFERENCE_MAX_SIDE, workersAiFromEnv } = await loadGenerator();
const envFile = join(root, 'apps/web/.env.local');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const { values } = parseArgs({
  options: {
    first: { type: 'string' },
    second: { type: 'string' },
    out: { type: 'string' },
    seed: { type: 'string' },
  },
});
if (!values.first || !values.second || !values.out) {
  console.error('Usage: --first <photo> --second <photo> --out <file.webp> [--seed n]');
  process.exit(2);
}

const config = workersAiFromEnv();
if (!config) {
  console.error(
    'Workers AI is not configured. Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN to\n' +
      'apps/web/.env.local (token permission: "Workers AI"). See apps/web/lib/ai/childhood-portrait.ts.',
  );
  process.exit(2);
}

/** Upright, under 512×512, JPEG: what FLUX.2 on Workers AI accepts as a reference. */
const reference = async (path) => ({
  bytes: new Uint8Array(
    await sharp(await readFile(path))
      .rotate()
      .resize(REFERENCE_MAX_SIDE, REFERENCE_MAX_SIDE, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 90 })
      .toBuffer(),
  ),
  type: 'image/jpeg',
});

const seed = values.seed === undefined ? undefined : Number(values.seed);
console.log(`Generating with ${config.model ?? 'the default model'}…`);
const image = await generateChildhoodPortrait(
  {
    first: await reference(values.first),
    second: await reference(values.second),
    ...(Number.isFinite(seed) ? { seed } : {}),
  },
  config,
);

const output = sharp(Buffer.from(image.bytes));
const { width, height } = await output.metadata();
// The average colour: a calm placeholder while the photo loads.
const { channels } = await output.stats();
const hex = (n) => Math.round(n).toString(16).padStart(2, '0');
await mkdir(dirname(values.out), { recursive: true });
await writeFile(values.out, await output.webp({ quality: 86 }).toBuffer());

// Site photos are staged here, then uploaded: node scripts/site-photos.mjs upload apps/web/.site-photos
const publicDir = join(root, 'apps/web/.site-photos');
const rel = relative(publicDir, values.out);
const src = rel.startsWith('..') ? values.out : `/${rel.split('\\').join('/')}`;
console.log(`Saved ${values.out} (${String(width)}×${String(height)}).`);
console.log('story.data.childhood:');
console.log(
  JSON.stringify(
    {
      src,
      width,
      height,
      alt: 'The two of us as children, side by side',
      placeholderColor: `#${channels
        .slice(0, 3)
        .map((c) => hex(c.mean))
        .join('')}`,
    },
    null,
    2,
  ),
);
