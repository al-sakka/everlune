#!/usr/bin/env node
/**
 * Generates the abstract sample artwork used by fixtures and previews.
 *
 * We do not ship stock photography in the repository (licensing). Instead we render soft,
 * photographic-feeling compositions (gradients + blurred light) from seeded SVG, encode
 * them as progressive JPEG, and record their dimensions and dominant color.
 *
 * Film grain is added on purpose: smooth gradients compress to ~20 KB, which would make
 * performance benchmarks unrealistically optimistic. Grain gives the files photographic
 * entropy (hundreds of KB at full size), so image delivery is measured honestly.
 *
 * Deterministic: the same seed always produces the same image.
 * Usage: node scripts/generate-sample-images.mjs
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'apps/web/.site-photos/samples'); // Not committed: upload with `node scripts/site-photos.mjs upload apps/web/.site-photos`.

/** Mulberry32 PRNG — tiny, seedable, good enough for art. */
const prng = (seed) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const PALETTES = {
  champagne: ['#f3e7d3', '#e2c9a6', '#c9a27c', '#fff8ee', '#b08968'],
  blush: ['#f8e1e4', '#f1c6cc', '#e8a5b0', '#fff5f6', '#c97b89'],
  night: ['#1c1a24', '#3a3142', '#8a6d3b', '#d4b483', '#5b4a63'],
  sage: ['#e4eadf', '#c3d0bb', '#9fb39a', '#f6f8f3', '#6f8b6e'],
  dusk: ['#2b2d42', '#8d99ae', '#edf2f4', '#ef8354', '#4f5d75'],
  ivory: ['#faf7f2', '#ece4d8', '#d8ccb9', '#ffffff', '#a39887'],
};

const artwork = ({ width, height, palette, seed, orbs = 14 }) => {
  const rand = prng(seed);
  const colors = PALETTES[palette];
  const pick = () => colors[Math.floor(rand() * colors.length)];
  const angle = Math.floor(rand() * 360);
  const circles = Array.from({ length: orbs }, () => {
    const r = (0.08 + rand() * 0.28) * Math.min(width, height);
    return `<circle cx="${(rand() * width).toFixed(0)}" cy="${(rand() * height).toFixed(0)}" r="${r.toFixed(0)}" fill="${pick()}" fill-opacity="${(0.35 + rand() * 0.5).toFixed(2)}"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="g" gradientTransform="rotate(${angle} 0.5 0.5)">
      <stop offset="0" stop-color="${colors[0]}"/><stop offset="0.55" stop-color="${colors[1]}"/><stop offset="1" stop-color="${colors[4]}"/>
    </linearGradient>
    <radialGradient id="v" cx="50%" cy="45%" r="75%"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.28"/></radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <g>${circles}</g>
  <rect width="100%" height="100%" fill="url(#v)"/>
</svg>`;
};

/** Seeded RGB grain centred on mid-grey (neutral under soft-light blending). */
const grain = (width, height, seed) => {
  const rand = prng(seed * 7919);
  const data = Buffer.alloc(width * height * 3);
  for (let i = 0; i < width * height; i++) {
    const v = 128 + Math.round((rand() - 0.5) * 70);
    data[i * 3] = v;
    data[i * 3 + 1] = v;
    data[i * 3 + 2] = v;
  }
  return data;
};

const IMAGES = [
  { name: 'hero-champagne', width: 2400, height: 1600, palette: 'champagne', seed: 11 },
  { name: 'hero-night', width: 2400, height: 1600, palette: 'night', seed: 21 },
  { name: 'hero-blush-portrait', width: 1600, height: 2400, palette: 'blush', seed: 31 },
  { name: 'portrait-partner-1', width: 1200, height: 1500, palette: 'ivory', seed: 41, orbs: 8 },
  { name: 'portrait-partner-2', width: 1200, height: 1500, palette: 'sage', seed: 42, orbs: 8 },
  { name: 'gallery-01', width: 1600, height: 1200, palette: 'champagne', seed: 101 },
  { name: 'gallery-02', width: 1200, height: 1600, palette: 'blush', seed: 102 },
  { name: 'gallery-03', width: 1400, height: 1400, palette: 'sage', seed: 103 },
  { name: 'gallery-04', width: 1600, height: 1067, palette: 'dusk', seed: 104 },
  { name: 'gallery-05', width: 1200, height: 1800, palette: 'night', seed: 105 },
  { name: 'gallery-06', width: 1600, height: 1200, palette: 'ivory', seed: 106 },
  { name: 'gallery-07', width: 1400, height: 1400, palette: 'blush', seed: 107 },
  { name: 'gallery-08', width: 1200, height: 1600, palette: 'champagne', seed: 108 },
];

await mkdir(outDir, { recursive: true });
const manifest = {};
for (const image of IMAGES) {
  // Render small, apply a true Gaussian blur (librsvg's large-radius blur shows box artifacts),
  // upscale, then add full-resolution grain.
  const scale = 4;
  const small = {
    ...image,
    width: Math.round(image.width / scale),
    height: Math.round(image.height / scale),
  };
  const sigma = Math.min(small.width, small.height) * 0.07;
  const soft = await sharp(Buffer.from(artwork(small)))
    .blur(sigma)
    .resize(image.width, image.height, { kernel: 'cubic' })
    .png()
    .toBuffer();
  const pipeline = sharp(soft)
    .composite([
      {
        input: grain(image.width, image.height, image.seed),
        raw: { width: image.width, height: image.height, channels: 3 },
        blend: 'soft-light',
      },
    ])
    .jpeg({ quality: 78, progressive: true, mozjpeg: true });
  const buffer = await pipeline.toBuffer();
  const { dominant } = await sharp(buffer).stats();
  const hex = `#${[dominant.r, dominant.g, dominant.b].map((c) => c.toString(16).padStart(2, '0')).join('')}`;
  await writeFile(join(outDir, `${image.name}.jpg`), buffer);
  manifest[image.name] = {
    src: `/samples/${image.name}.jpg`,
    width: image.width,
    height: image.height,
    placeholderColor: hex,
  };
  console.log(
    `${image.name}.jpg  ${image.width}x${image.height}  ${(buffer.length / 1024).toFixed(0)} KB  ${hex}`,
  );
}
// Image metadata (dimensions, dominant color) consumed by the fixtures package.
await writeFile(
  join(root, 'packages/fixtures/src/images.json'),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
