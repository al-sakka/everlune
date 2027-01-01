/**
 * The pictures of the welcome email (apps/web/lib/server/welcome-email.ts), in
 * apps/web/public/email/, in both languages, and the homepage's Arabic link preview
 * (public/og/everlune-ar.jpg). Email apps cannot use our fonts or layouts, so what must look exactly
 * right is drawn here: the design each hero opens on, the small openings and a guest's card.
 *
 *   node scripts/make-welcome-images.mjs [--language ar]
 *
 * Needs the designs' openings in apps/web/.site-photos and public/previews/ar
 * (scripts/capture-showcase-previews.mjs, and the same with --language ar) and a production build, for its fonts. Email apps keep pictures for good: when one changes, give
 * the folder a new version here and in welcome-email.ts.
 */
import { mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const web = join(import.meta.dirname, '../apps/web');
const { chromium } = createRequire(join(web, 'package.json'))('@playwright/test');
const DESIGNS = ['floral', 'celestial', 'deco', 'andalus', 'pearl', 'voyage', 'dunes'];

const data = (path, type) => `data:${type};base64,${readFileSync(path).toString('base64')}`;
const OPENINGS = { en: '.site-photos/showcase-photos/previews', ar: 'public/previews/ar' };
const opening = (id, language = 'en') =>
  data(join(web, OPENINGS[language], `${id}-envelope.webp`), 'image/webp');

/** The build's own font faces, with their files inlined. */
const chunks = join(web, '.next/static/chunks');
const faces = readdirSync(chunks)
  .filter((name) => name.endsWith('.css'))
  .flatMap(
    (name) => readFileSync(join(chunks, name), 'utf8').match(/@font-face\s*\{[^}]*\}/g) ?? [],
  )
  .filter(
    (face) =>
      /Marcellus|Great Vibes|Parisienne|Amiri|Aref Ruqaa|IBM Plex Sans Arabic/.test(face) &&
      face.includes('url('),
  )
  .map((face) =>
    face.replace(/url\(["']?[^)"']*\/([^/)"']+\.woff2)["']?\)/g, (_, file) => {
      return `url(${data(join(web, '.next/static/media', file), 'font/woff2')})`;
    }),
  )
  .join('\n');

const base = `<!doctype html><meta charset="utf-8"><style>${faces}
  *{box-sizing:border-box;margin:0} body{overflow:hidden;font-family:Marcellus,Amiri,serif}</style>`;

/** Small stars, the same on every run. */
const stars = Array.from({ length: 46 }, (_, i) => {
  const at = (seed) => (Math.abs(Math.sin((i + 1) * seed)) * 1e4) % 1;
  const size = 2 + at(7.3) * 3;
  return `<i style="position:absolute;border-radius:50%;background:#e6cfa6;left:${at(12.9) * 1200}px;top:${at(78.2) * 720}px;width:${size}px;height:${size}px;opacity:${0.25 + at(3.7) * 0.6}"></i>`;
}).join('');

const hero = (id, language) => {
  const at = DESIGNS.indexOf(id);
  const beside = (step) =>
    opening(DESIGNS[(at + step + DESIGNS.length) % DESIGNS.length], language);
  const card = (src, style) =>
    `<img src="${src}" style="position:absolute;border-radius:34px;object-fit:cover;object-position:50% 38%;${style}">`;
  const side =
    'width:380px;height:680px;top:210px;filter:brightness(.62) saturate(.85);box-shadow:0 30px 70px rgb(0 0 0/.5);';
  return `${base}<style>body{width:1200px;height:1000px;position:relative;background:
      radial-gradient(620px 520px at 50% 42%,#7a3a5f 0,#4a1c39 45%,transparent 100%),#2a1022}</style>
    ${stars}
    ${card(beside(-1), `${side}left:92px;transform:rotate(-8deg)`)}
    ${card(beside(1), `${side}right:92px;transform:rotate(8deg)`)}
    ${card(opening(id, language), 'width:500px;height:850px;left:350px;top:80px;box-shadow:0 0 0 2px rgb(230 207 166/.55),0 0 0 12px rgb(42 16 34/.55),0 40px 110px rgb(0 0 0/.65)')}
    <div style="position:absolute;inset:auto 0 0;height:170px;background:linear-gradient(transparent,#2a1022 88%)"></div>`;
};

const tile = (id, language) => `${base}<style>body{width:360px;height:460px}</style>
  <img src="${opening(id, language)}" style="width:360px;height:460px;object-fit:cover;object-position:50% 40%">`;

/** What one guest receives: the name, the couple's signature and the seal. */
const seal = (
  initials,
) => `<svg viewBox="0 0 120 120" width="138" height="138"><defs><radialGradient id="w" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#a8466f"/><stop offset=".55" stop-color="#7a1f47"/><stop offset="1" stop-color="#541231"/></radialGradient></defs>
  <path d="M60 4c12-3 18 7 29 11s19 9 21 20 8 17 6 28-10 15-14 26-14 15-25 19-18 9-29 5-19-3-28-12S9 86 6 74s-2-20 4-31 9-22 21-28S48 7 60 4Z" fill="url(#w)"/><circle cx="60" cy="60" r="38" fill="none" stroke="#4a0f2b" stroke-opacity=".55" stroke-width="2.5"/><circle cx="60" cy="61.500" r="38" fill="none" stroke="#d58aac" stroke-opacity=".5" stroke-width="1"/>
  <text x="60" y="69" text-anchor="middle" font-family="Marcellus, Amiri" font-size="25" fill="#f0d5e0">${initials}</text></svg>`;
const GUEST = {
  en: {
    dir: 'ltr',
    dear: 'Dear',
    name: 'Sara',
    line: 'you are invited, by name',
    couple: 'Layla &amp; Omar',
    script: "'Great Vibes'",
    initials: 'L&amp;O',
  },
  ar: {
    dir: 'rtl',
    dear: 'إلى',
    name: 'سارة',
    line: 'هذه الدعوة باسمك',
    couple: 'ليلى وعمر',
    script: "'Aref Ruqaa'",
    initials: 'ل&amp;ع',
  },
};
const guest = ({
  dir,
  dear,
  name,
  line,
  couple,
  script,
  initials,
}) => `${base}<style>body{width:1080px;height:640px;position:relative;background:radial-gradient(700px 460px at 50% 40%,#fff 0,#f3ecf1 75%)}</style>
  <div style="position:absolute;left:200px;top:96px;width:680px;height:470px;border-radius:12px;background:#ecdfe6;transform:rotate(-4deg);box-shadow:0 20px 50px rgb(43 20 36/.16)"></div>
  <div style="position:absolute;left:200px;top:80px;width:680px;height:470px;border-radius:12px;background:#fffdfb;box-shadow:0 26px 60px rgb(43 20 36/.22);text-align:center;color:#2b1424" dir="${dir}">
    <div style="position:absolute;inset:18px;border:1.500px solid #c8a670;border-radius:6px"></div>
    <p style="margin-top:66px;font-size:26px;letter-spacing:${dir === 'rtl' ? 0 : '.06em'};color:#7d5d2f">${dear}</p>
    <p style="font-size:78px;line-height:1.15">${name}</p>
    <p style="margin-top:10px;font-size:27px;color:#6d5967">${line}</p>
    <p style="position:absolute;left:74px;bottom:62px;font-family:${script};font-size:62px;color:#2b1424">${couple}</p>
    <div style="position:absolute;left:74px;bottom:58px;width:310px;border-bottom:1.500px solid #d9c9d2"></div>
    <div style="position:absolute;right:62px;bottom:40px;filter:drop-shadow(0 8px 10px rgb(43 20 36/.35))">${seal(initials)}</div>
  </div>`;

/** The Arabic twin of public/og/everlune-en.jpg. */
const linkPreview = () => {
  const phone = (id, style) =>
    `<img src="${opening(id, 'ar')}" style="position:absolute;width:250px;height:541px;border-radius:34px;border:7px solid #150710;box-shadow:0 30px 70px rgb(0 0 0/.55);${style}">`;
  return `${base}<style>body{width:1200px;height:630px;position:relative;background:
      radial-gradient(640px 560px at 27% 50%,#7a3a5f 0,#4a1c39 45%,transparent 100%),#2a1022;color:#fff}</style>
    ${stars}
    ${phone('celestial', 'left:36px;top:96px;transform:rotate(-7deg)')}
    ${phone('andalus', 'left:336px;top:96px;transform:rotate(7deg)')}
    ${phone('floral', 'left:186px;top:58px')}
    <div dir="rtl" style="position:absolute;right:72px;top:0;height:630px;width:480px;display:flex;flex-direction:column;justify-content:center;gap:22px;font-family:Amiri">
      <p style="font-family:Marcellus;font-size:38px;color:#e6cfa6">Everlune</p>
      <p style="font-size:76px;line-height:1.35">قصة حبكما،<br>تُروى كفيلم.</p>
      <p style="font-family:'IBM Plex Sans Arabic';font-size:28px;line-height:1.6;color:#cdb6c4">دعوات زفاف ترسلها على واتساب.</p>
    </div>`;
};

const browser = await chromium.launch();
const page = await browser.newPage();
const shoot = async (html, path, width, height, quality) => {
  await page.setViewportSize({ width, height });
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate('document.fonts.ready');
  await sharp(await page.screenshot())
    .jpeg({ quality, mozjpeg: true })
    .toFile(path);
  console.log(path.slice(web.length + 1), `${String(Math.round(statSync(path).size / 1024))} KB`);
};
const FOLDERS = { en: 'public/email/v1', ar: 'public/email/v1-ar' };
const { values } = parseArgs({ options: { language: { type: 'string', multiple: true } } });
const languages = values.language ?? ['en', 'ar'];
for (const language of languages) {
  const out = join(web, FOLDERS[language]);
  mkdirSync(out, { recursive: true });
  for (const id of DESIGNS) {
    await shoot(hero(id, language), join(out, `hero-${id}.jpg`), 1200, 1000, 74);
    await shoot(tile(id, language), join(out, `opening-${id}.jpg`), 360, 460, 72);
  }
  await shoot(guest(GUEST[language]), join(out, 'by-name.jpg'), 1080, 640, 76);
}
if (languages.includes('ar')) {
  await shoot(linkPreview(), join(web, 'public/og/everlune-ar.jpg'), 1200, 630, 80);
}
await browser.close();
await sharp(join(web, '../../brand/everlune-logo-light.png'))
  .resize(340)
  .png({ palette: true })
  .toFile(join(web, FOLDERS.en, 'logo.png'));
