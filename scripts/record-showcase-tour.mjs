#!/usr/bin/env node
/* global document, window, requestAnimationFrame, createImageBitmap, VideoEncoder, VideoFrame, OffscreenCanvas -- used only inside callbacks Playwright evaluates in the page. */
/**
 * Records the homepage phone's video: the real example invitation (/embed/<template>?envelope)
 * at a phone viewport. The envelope is opened and the story glides from moment to moment
 * through the countdown and RSVP. The last frames cross-fade back to the envelope so the video
 * loops without a cut.
 *
 * The video is H.264 in a plain (faststart) MP4, which every iPhone and Android phone plays
 * inline. It is encoded by the browser's own WebCodecs encoder, so no ffmpeg is needed.
 *
 * Usage (with a production server running, e.g. `pnpm --filter @everlune/web start`):
 *   node scripts/record-showcase-tour.mjs [--base http://localhost:3000] [--template floral]
 *     [--language ar]
 * Writes apps/web/.site-photos/showcase-photos/previews/<template>-tour.mp4. Upload it with
 * `node scripts/site-photos.mjs upload apps/web/.site-photos`, and give a re-recorded video
 * a new file name, because site files are cached for a year.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(join(root, 'apps/web/package.json'));
const { chromium } = require('@playwright/test');

const { values } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://localhost:3000' },
    template: { type: 'string', default: 'floral' },
    language: { type: 'string', default: 'en' },
    out: { type: 'string' },
    bitrate: { type: 'string', default: '800000' },
  },
});

/** The invitation at a real phone viewport, captured at 2x. */
const VIEWPORT = { width: 390, height: 844 };
/** Output size: sharp on a phone-sized frame and light to download (even numbers for H.264). */
const OUT = { width: 600, height: 1298 };
const FPS = 30;
/** Cross-fade from the last moment back to the envelope, so the loop has no cut. */
const LOOP_FADE_S = 0.8;

const outDir = join(root, 'apps/web/.site-photos/showcase-photos/previews');
const arabic = values.language === 'ar';
const outFile = values.out ?? join(outDir, `${values.template}-tour${arabic ? '-ar' : ''}.mp4`);
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
const page = await context.newPage();
await page.goto(`${values.base}${arabic ? '/ar' : ''}/embed/${values.template}?envelope`, {
  waitUntil: 'load',
});
await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
await page.locator('[data-opening] [role="dialog"] button').waitFor({ timeout: 10_000 });
await page.evaluate(() => document.fonts.ready);
// The same resting envelope as the poster (capture-showcase-previews.mjs).
await page.waitForTimeout(1800);

// Every painted frame, with the time it was painted.
const frames = [];
const cdp = await context.newCDPSession(page);
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  frames.push({ data, t: metadata.timestamp });
  void cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
});
await cdp.send('Page.startScreencast', {
  format: 'jpeg',
  quality: 92,
  maxWidth: VIEWPORT.width * 2,
  maxHeight: VIEWPORT.height * 2,
});

// The tour: rest on the envelope, open it, then glide from one composed moment to the next.
await page.evaluate(async () => {
  const ENVELOPE_HOLD_MS = 1500;
  const OPENING_MS = 3400;
  const HOLD_MS = 1900;
  const MS_PER_SCREEN = 1700;
  const MIN_GLIDE_MS = 1100;
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const ease = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

  await wait(ENVELOPE_HOLD_MS);
  document.querySelector('[data-opening] [role="dialog"] button')?.click();
  await wait(OPENING_MS + HOLD_MS * 0.6);

  const world = document.querySelector('.sw-world');
  const stage = world?.querySelector('.sw-stage');
  if (!world || !stage) throw new Error('No scroll-world on the page');
  const screens = new Set();
  for (const scene of document.querySelectorAll('[data-sw-rest]')) {
    screens.add(Number(scene.dataset.swRest));
  }
  for (const layer of document.querySelectorAll('[data-sw-at]:not([data-sw-decor])')) {
    screens.add(Number(layer.dataset.swAt?.split(' ')[1]));
  }
  const sorted = [...screens].filter(Number.isFinite).sort((a, b) => a - b);
  const merged = sorted.filter((v, i) => i === 0 || v - (sorted[i - 1] ?? 0) > 0.5);
  const stops = [0, ...merged.map((s) => world.offsetTop + s * stage.clientHeight)];

  for (const to of stops.slice(1)) {
    const from = window.scrollY;
    const duration = Math.max(
      MIN_GLIDE_MS,
      (Math.abs(to - from) / window.innerHeight) * MS_PER_SCREEN,
    );
    await new Promise((resolve) => {
      let t0 = 0;
      const step = (now) => {
        t0 ||= now;
        const t = Math.min(1, (now - t0) / duration);
        window.scrollTo({ top: from + (to - from) * ease(t), behavior: 'instant' });
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
    await wait(HOLD_MS);
  }
});
await cdp.send('Page.stopScreencast');
await page.close();

if (frames.length < 2) throw new Error('No frames were captured');
const start = frames[0].t;
const end = frames.at(-1).t;
const total = end - start + LOOP_FADE_S;
const outCount = Math.round(total * FPS);
console.log(
  `Captured ${frames.length} frames over ${(end - start).toFixed(1)} s ` +
    `(${(frames.length / (end - start)).toFixed(1)} fps); encoding ${outCount} frames.`,
);

// Encode in a page on the same origin (WebCodecs needs a secure context; localhost is one).
const encoderPage = await context.newPage();
await encoderPage.goto(`${values.base}/sign-in`);
const chunks = [];
let description;
await encoderPage.exposeFunction('emitChunk', (b64, key, timestamp) => {
  chunks.push({ bytes: Buffer.from(b64, 'base64'), key, timestamp });
});
await encoderPage.exposeFunction('emitDescription', (b64) => {
  description = Buffer.from(b64, 'base64');
});
await encoderPage.evaluate(
  ({ out, fps, bitrate }) => {
    const toB64 = (bytes) => {
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      return btoa(s);
    };
    const canvas = new OffscreenCanvas(out.width, out.height);
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const encoder = new VideoEncoder({
      output: (chunk, meta) => {
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        if (meta?.decoderConfig?.description) {
          window.emitDescription(toB64(new Uint8Array(meta.decoderConfig.description)));
        }
        window.emitChunk(toB64(bytes), chunk.type === 'key', chunk.timestamp);
      },
      error: (e) => {
        throw e;
      },
    });
    encoder.configure({
      codec: 'avc1.640028',
      width: out.width,
      height: out.height,
      bitrate,
      framerate: fps,
      latencyMode: 'quality',
      avc: { format: 'avc' },
    });
    const bitmaps = new Map();
    const bitmap = async (index, b64) => {
      if (!bitmaps.has(index)) {
        const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
        bitmaps.set(index, await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' })));
      }
      return bitmaps.get(index);
    };
    window.encodeFrame = async (n, index, b64, fade, firstB64) => {
      ctx.globalAlpha = 1;
      ctx.drawImage(await bitmap(index, b64), 0, 0, out.width, out.height);
      if (fade > 0) {
        ctx.globalAlpha = fade;
        ctx.drawImage(await bitmap(0, firstB64), 0, 0, out.width, out.height);
      }
      // Keep only the first frame (for the loop fade) and the current one.
      for (const [key, value] of bitmaps) {
        if (key !== 0 && key !== index) {
          value.close();
          bitmaps.delete(key);
        }
      }
      const frame = new VideoFrame(canvas, {
        timestamp: Math.round((n * 1e6) / fps),
        duration: Math.round(1e6 / fps),
      });
      // A keyframe every two seconds keeps the loop's seek back to the start instant.
      encoder.encode(frame, { keyFrame: n % (fps * 2) === 0 });
      frame.close();
      while (encoder.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 5));
    };
    window.finishEncoding = () => encoder.flush();
  },
  { out: OUT, fps: FPS, bitrate: Number(values.bitrate) },
);

let source = 0;
for (let n = 0; n < outCount; n += 1) {
  const t = start + n / FPS;
  while (source + 1 < frames.length && frames[source + 1].t <= t) source += 1;
  const fadeStart = end;
  const fade = t > fadeStart ? Math.min(1, (t - fadeStart) / LOOP_FADE_S) : 0;
  // Ease the cross-fade so it settles gently on the envelope.
  const eased = fade * fade * (3 - 2 * fade);
  await encoderPage.evaluate(
    ([i, index, b64, f, first]) => window.encodeFrame(i, index, b64, f, first),
    [n, source, frames[source].data, eased, frames[0].data],
  );
}
await encoderPage.evaluate(() => window.finishEncoding());
await browser.close();

if (!description) throw new Error('The encoder gave no decoder configuration');
for (let i = 1; i < chunks.length; i += 1) {
  if (chunks[i].timestamp <= chunks[i - 1].timestamp) {
    throw new Error('Frames out of order (B-frames): this muxer writes no composition offsets');
  }
}

// ---- A minimal faststart MP4: ftyp, moov (one H.264 track), mdat. ----
const u32 = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
};
const u16 = (n) => {
  const b = Buffer.alloc(2);
  b.writeUInt16BE(n);
  return b;
};
const box = (type, ...parts) => {
  const body = Buffer.concat(parts);
  return Buffer.concat([u32(body.length + 8), Buffer.from(type, 'latin1'), body]);
};
const full = (type, version, flags, ...parts) =>
  box(type, Buffer.from([version, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255]), ...parts);
const zeros = (n) => Buffer.alloc(n);
const MATRIX = Buffer.concat([0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000].map(u32));

const TIMESCALE = FPS * 1000;
const sampleDelta = 1000;
const mediaDuration = chunks.length * sampleDelta;
const movieDuration = Math.round((chunks.length / FPS) * 1000);
const sizes = chunks.map((c) => c.bytes.length);
const keyframes = chunks.flatMap((c, i) => (c.key ? [i + 1] : []));

const moovWith = (dataOffset) =>
  box(
    'moov',
    full(
      'mvhd',
      0,
      0,
      u32(0),
      u32(0),
      u32(1000),
      u32(movieDuration),
      u32(0x10000),
      u16(0x100),
      zeros(10),
      MATRIX,
      zeros(24),
      u32(2),
    ),
    box(
      'trak',
      full(
        'tkhd',
        0,
        3,
        u32(0),
        u32(0),
        u32(1),
        u32(0),
        u32(movieDuration),
        zeros(8),
        u16(0),
        u16(0),
        u16(0),
        u16(0),
        MATRIX,
        u32(OUT.width << 16),
        u32(OUT.height << 16),
      ),
      box(
        'mdia',
        full('mdhd', 0, 0, u32(0), u32(0), u32(TIMESCALE), u32(mediaDuration), u16(0x55c4), u16(0)),
        full(
          'hdlr',
          0,
          0,
          u32(0),
          Buffer.from('vide', 'latin1'),
          zeros(12),
          Buffer.from('VideoHandler\0', 'latin1'),
        ),
        box(
          'minf',
          full('vmhd', 0, 1, zeros(8)),
          box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box(
            'stbl',
            full(
              'stsd',
              0,
              0,
              u32(1),
              box(
                'avc1',
                zeros(6),
                u16(1),
                zeros(16),
                u16(OUT.width),
                u16(OUT.height),
                u32(0x480000),
                u32(0x480000),
                u32(0),
                u16(1),
                zeros(32),
                u16(0x18),
                u16(0xffff),
                box('avcC', description),
              ),
            ),
            full('stts', 0, 0, u32(1), u32(chunks.length), u32(sampleDelta)),
            full('stss', 0, 0, u32(keyframes.length), ...keyframes.map(u32)),
            full('stsc', 0, 0, u32(1), u32(1), u32(chunks.length), u32(1)),
            full('stsz', 0, 0, u32(0), u32(chunks.length), ...sizes.map(u32)),
            full('stco', 0, 0, u32(1), u32(dataOffset)),
          ),
        ),
      ),
    ),
  );

const ftyp = box(
  'ftyp',
  Buffer.from('isom', 'latin1'),
  u32(0x200),
  Buffer.from('isomiso2avc1mp41', 'latin1'),
);
const moovSize = moovWith(0).length;
const moov = moovWith(ftyp.length + moovSize + 8);
const mdatBody = Buffer.concat(chunks.map((c) => c.bytes));
const mdat = Buffer.concat([u32(mdatBody.length + 8), Buffer.from('mdat', 'latin1'), mdatBody]);
await writeFile(outFile, Buffer.concat([ftyp, moov, mdat]));
console.log(
  `${outFile}: ${(chunks.length / FPS).toFixed(1)} s, ${(
    (ftyp.length + moov.length + mdat.length) /
    1024 /
    1024
  ).toFixed(2)} MB, ${keyframes.length} keyframes`,
);
