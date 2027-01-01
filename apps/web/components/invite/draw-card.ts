import {
  type CardDetails,
  type CardFont,
  type CardSource,
  TALL_CARD,
  WIDE_CARD,
} from '@/lib/invite/card';
import { directionOf, type Language } from '@/lib/language';
import { type Ink, inkBounds } from '@/lib/invite/ink';
import { backdrop, type Box, type Context, frame, mix, photoShape, polygon } from './card-art';
import { strokeInk } from './stroke-ink';

/**
 * Draws a guest's photo on a canvas: their name, the invitation in short, the couple's signature
 * and a wax seal, in the invitation's own design. Drawn in the couple's browser, which has the
 * fonts and the photo already, so nothing is rendered on the server.
 */

export interface CardAssets {
  readonly photo: HTMLImageElement | null;
  readonly emblem: HTMLImageElement | null;
  /** False when the couple's picture should be there but did not load. */
  readonly complete: boolean;
}

/** How long a picture or a font may take: a stalled connection must not hold up sending. */
const PATIENCE_MS = 7000;

const inTime = <T>(work: Promise<T>, otherwise: T): Promise<T> =>
  Promise.race([
    work,
    new Promise<T>((resolve) => {
      setTimeout(resolve, PATIENCE_MS, otherwise);
    }),
  ]);

/** The card's own words, in the invitation's language. */
const WORDS = {
  en: {
    dear: 'Dear',
    guest: 'Guest’s name',
    signed: 'Digitally signed · No.',
    unsigned: 'Ready to sign',
  },
  ar: {
    dear: 'إلى',
    guest: 'اسم الضيف',
    signed: 'موقّعة رقميًا · رقم',
    unsigned: 'جاهزة للتوقيع',
  },
} as const;

interface CardGuest {
  /** Empty while the couple has not typed one: the card shows where it goes. */
  readonly name: string;
  /** The signature's number; null while the invitation is not signed yet. */
  readonly number: string | null;
}

const SCRIPT: CardFont = {
  variables: ['--el-font-src-parisienne', '--el-font-src-aref-ruqaa'],
  fallback: 'cursive',
};

const loadImage = (src: string): Promise<HTMLImageElement | null> =>
  new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      resolve(image);
    };
    // A card without its photo is still a card.
    image.onerror = () => {
      resolve(null);
    };
    image.src = src;
  });

const emblemOf = ({ template }: CardDetails) =>
  `/templates/${template}/${template === 'floral' ? 'rings' : 'emblem'}.webp`;

export const loadCardAssets = async (details: CardDetails): Promise<CardAssets> => {
  const { photo: wanted } = details;
  const load = async (src: string) => (await loadImage(src)) ?? loadImage(src);
  const photo = wanted ? await inTime(load(wanted.src), null) : null;
  return {
    photo,
    emblem: photo ? null : await inTime(loadImage(emblemOf(details)), null),
    complete: !wanted || photo !== null,
  };
};

/** `font-family` for a canvas: the self-hosted faces have generated names, kept in variables. */
const family = (font: CardFont): string => {
  const style = getComputedStyle(document.documentElement);
  return [
    ...font.variables.map((name) => style.getPropertyValue(name).trim()).filter(Boolean),
    font.fallback,
  ].join(', ');
};

/**
 * Fonts load only when used, and a canvas does not wait for them: ask for these letters first.
 * False when one did not arrive.
 */
export const loadCardFonts = async (
  details: CardDetails,
  guest: string,
  language: Language,
): Promise<boolean> => {
  const { heading, body, accent } = details.fonts;
  const words = `${guest} ${Object.values(WORDS[language]).join(' ')} ${details.couple} ${details.invite} ${details.date} ${details.time} ${details.venue} ${details.address} 0123456789`;
  const style = getComputedStyle(document.documentElement);
  // Each face by itself: the variables also name a metric-matched system font, and where that is
  // missing the whole request would fail before the real face had arrived.
  const faces = new Set(
    [heading, body, accent, SCRIPT]
      .flatMap((font) => font.variables)
      .map((name) => style.getPropertyValue(name).split(',')[0]?.trim())
      .filter(Boolean),
  );
  const loaded = [...faces].map((face) =>
    document.fonts.load(`40px ${face ?? ''}`, words).then(
      () => true,
      () => false,
    ),
  );
  return inTime(
    Promise.all(loaded).then((all) => all.every(Boolean)),
    false,
  );
};

interface TextOptions {
  readonly font: CardFont;
  readonly size: number;
  readonly max: number;
  readonly color: string;
  /** The tallest the letters may rise above their line: Arabic script reaches higher. */
  readonly rise?: number;
  /** The smallest it may become, as a part of `size`. */
  readonly least?: number;
}

const useFont = (ctx: Context, font: CardFont, px: number) => {
  ctx.font = `${px.toFixed(1)}px ${family(font)}`;
};

/** One line, made smaller until it fits, and cut only when it would become hard to read. */
const line = (ctx: Context, text: string, x: number, y: number, options: TextOptions) => {
  const { font, size, max, color, rise = Infinity, least = 0.5 } = options;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  useFont(ctx, font, size);
  const { width, actualBoundingBoxAscent: ascent } = ctx.measureText(text);
  const smallest = size * least;
  let px = Math.max(
    smallest,
    size * Math.min(1, max / Math.max(1, width), rise / Math.max(1, ascent)),
  );
  useFont(ctx, font, px);
  // Letters do not always shrink in proportion (hinting): step down until the line does fit.
  while (ctx.measureText(text).width > max && px > smallest) {
    px = Math.max(smallest, px - 0.5);
    useFont(ctx, font, px);
  }
  let shown = text;
  while (ctx.measureText(shown).width > max && shown.length > 4) {
    shown = `${shown.replace(/…$/, '').slice(0, -1).trimEnd()}…`;
  }
  ctx.fillText(shown, x, y);
};

export interface CardInput extends CardSource {
  /** The invitation's, not the site's. */
  readonly language: Language;
  readonly assets: CardAssets;
  readonly guest: CardGuest;
}

/** Text on one line when it fits, else on two of about the same length. */
const balanced = (ctx: Context, text: string, options: TextOptions): readonly string[] => {
  useFont(ctx, options.font, options.size);
  const words = text.split(' ');
  if (words.length < 2 || ctx.measureText(text).width <= options.max) return [text];
  const longest = (pair: readonly string[]) =>
    Math.max(...pair.map((part) => ctx.measureText(part).width));
  return words
    .slice(1)
    .map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
    .reduce((best, pair) => (longest(pair) < longest(best) ? pair : best));
};

/** A sentence around `y`: a second line takes half its room above and half below. */
const sentence = (ctx: Context, text: string, x: number, y: number, options: TextOptions) => {
  const lines = balanced(ctx, text, options);
  const gap = options.size * 1.3;
  lines.forEach((part, i) => {
    line(ctx, part, x, y + (i - (lines.length - 1) / 2) * gap, options);
  });
};

/**
 * "Dear" and the guest's name, ending on `y`. A name is never cut: a long one takes two lines, and
 * grows upwards. Returns how far.
 */
const greeting = (
  ctx: Context,
  { details, guest, language }: CardInput,
  x: number,
  y: number,
  { size, max }: { size: number; max: number },
): number => {
  const { colors, fonts } = details;
  const options = {
    font: fonts.heading,
    max,
    color: guest.name ? colors.text : mix(colors.muted, colors.background, 0.45),
    least: 0.3,
  };
  const name = guest.name || WORDS[language].guest;
  // Names a little too long still read best on one line.
  const lines = balanced(ctx, name, { ...options, size: size * 0.74 });
  const two = lines.length > 1;
  const px = two ? size * 0.7 : size;
  const gap = px * 1.12;
  lines.forEach((part, i) => {
    line(ctx, part, x, y - (lines.length - 1 - i) * gap, { ...options, size: px, rise: px * 0.8 });
  });
  const grown = two ? gap - size * 0.24 : 0;
  line(ctx, WORDS[language].dear, x, y - size * 0.98 - grown, {
    font: fonts.body,
    size: 34,
    max,
    color: colors.muted,
  });
  return grown;
};

const rule = (ctx: Context, x: number, y: number, width: number, color: string) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - width / 2, y);
  ctx.lineTo(x - 14, y);
  ctx.moveTo(x + 14, y);
  ctx.lineTo(x + width / 2, y);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill(polygon(4, x, y, 6, 6));
};

/** The photo cropped around the couple's focal point, in the design's own shape. */
const picture = (
  ctx: Context,
  { details, assets }: { details: CardDetails; assets: CardAssets },
  box: Box,
) => {
  const { photo, emblem } = assets;
  if (!photo) {
    if (!emblem) return;
    const scale = Math.min((box.width * 1.1) / emblem.width, (box.height * 0.7) / emblem.height);
    const width = emblem.width * scale;
    const height = emblem.height * scale;
    ctx.drawImage(
      emblem,
      box.x + (box.width - width) / 2,
      box.y + (box.height - height) / 2,
      width,
      height,
    );
    return;
  }
  const { x: fx, y: fy } = details.photo ?? { x: 50, y: 50 };
  const scale = Math.max(box.width / photo.width, box.height / photo.height);
  const sw = box.width / scale;
  const sh = box.height / scale;
  photoShape(ctx, details, box, () => {
    ctx.drawImage(
      photo,
      (photo.width - sw) * (fx / 100),
      (photo.height - sh) * (fy / 100),
      sw,
      sh,
      box.x,
      box.y,
      box.width,
      box.height,
    );
  });
};

/** The couple's own signature, or their names in script. */
const signature = (
  ctx: Context,
  { details, ink }: { details: CardDetails; ink: Ink | null },
  box: Box,
) => {
  const color = details.colors.text;
  if (!ink) {
    line(ctx, details.couple, box.x + box.width / 2, box.y + box.height * 0.72, {
      font: SCRIPT,
      size: 62,
      max: box.width,
      color,
    });
    return;
  }
  const bounds = inkBounds(ink);
  const scale = Math.min(box.width / bounds.width, box.height / bounds.height);
  ctx.save();
  ctx.translate(
    box.x + (box.width - bounds.width * scale) / 2 - bounds.x * scale,
    box.y + (box.height - bounds.height * scale) / 2 - bounds.y * scale,
  );
  ctx.scale(scale, scale);
  ctx.strokeStyle = color;
  // Never hairlines, however far the signature is scaled down.
  strokeInk(ctx, ink, 2.4 / scale);
  ctx.restore();
};

/** Pressed wax with the couple's initials. `press`: 0 above the paper, 1 in it. */
const waxSeal = (
  ctx: Context,
  details: CardDetails,
  x: number,
  y: number,
  radius: number,
  press: number,
) => {
  if (press <= 0) return;
  const wax = mix(details.colors.accent, '#5a1020', 0.18);
  const dark = mix(wax, '#000000', 0.38);
  const light = mix(wax, '#ffffff', 0.32);
  ctx.save();
  ctx.globalAlpha = Math.min(1, press * 1.6);
  ctx.translate(x, y);
  const lift = 1 + (1 - press) * 0.55;
  ctx.scale(lift, lift);

  // The uneven edge wax leaves around a stamp.
  const edge = new Path2D();
  const points = 72;
  for (let i = 0; i <= points; i += 1) {
    const angle = (i / points) * Math.PI * 2;
    const r =
      radius *
      (1 +
        0.035 * Math.sin(angle * 5 + 0.6) +
        0.028 * Math.sin(angle * 8 + 2) +
        0.012 * Math.sin(angle * 13));
    edge.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  edge.closePath();
  const body = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, 0, 0, 0, radius * 1.1);
  body.addColorStop(0, light);
  body.addColorStop(0.45, wax);
  body.addColorStop(1, dark);
  ctx.shadowColor = 'rgb(20 8 14 / 0.38)';
  ctx.shadowBlur = 18 + (1 - press) * 30;
  ctx.shadowOffsetY = 8 + (1 - press) * 24;
  ctx.fillStyle = body;
  ctx.fill(edge);
  ctx.shadowColor = 'transparent';

  // The stamp's own ring, lit from the top left.
  const well = ctx.createLinearGradient(-radius, -radius, radius, radius);
  well.addColorStop(0, dark);
  well.addColorStop(1, light);
  ctx.strokeStyle = well;
  ctx.lineWidth = radius * 0.055;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.74, 0, Math.PI * 2);
  ctx.stroke();

  const [first, second] = details.initials;
  const letters = `${first}&${second}`;
  const options = { font: details.fonts.heading, size: radius * 0.66, max: radius * 1.2 } as const;
  line(ctx, letters, 1.5, radius * 0.2 + 2, { ...options, color: mix(wax, '#ffffff', 0.5) });
  line(ctx, letters, 0, radius * 0.2, { ...options, color: mix(wax, '#000000', 0.68) });
  ctx.restore();
};

/** The photo to send: 1080 × 1350. `press` moves the seal from above the card (0) into it (1). */
export const drawTallCard = (ctx: Context, input: CardInput, press = 1) => {
  const { details, guest, language } = input;
  const { colors, fonts } = details;
  const { width, height } = TALL_CARD;
  const middle = width / 2;
  const max = 820;
  ctx.direction = directionOf(language);
  ctx.clearRect(0, 0, width, height);
  backdrop(ctx, details, width, height);
  frame(ctx, details, width, height);

  const grown = greeting(ctx, input, middle, 684, { size: 96, max });
  picture(ctx, input, { x: middle - 175, y: 96, width: 350, height: 420 - grown });
  line(ctx, details.couple, middle, 782, {
    font: fonts.accent,
    size: 66,
    max,
    color: colors.accent,
  });
  sentence(ctx, details.invite, middle, 855, {
    font: fonts.body,
    size: 28,
    max: 720,
    color: colors.muted,
  });
  rule(ctx, middle, 912, 240, colors.accent);
  line(ctx, details.date, middle, 970, {
    font: fonts.heading,
    size: 44,
    max,
    color: colors.text,
  });
  line(ctx, `${details.time}  ·  ${details.venue}`, middle, 1020, {
    font: fonts.body,
    size: 32,
    max,
    color: colors.text,
  });
  line(ctx, details.address, middle, 1062, {
    font: fonts.body,
    size: 26,
    max,
    color: colors.muted,
  });

  signature(ctx, input, { x: middle - 330, y: 1096, width: 420, height: 112 });
  ctx.strokeStyle = colors.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(middle - 340, 1220);
  ctx.lineTo(middle + 100, 1220);
  ctx.stroke();
  line(
    ctx,
    // The number reads left to right in an Arabic line too.
    guest.number
      ? `${WORDS[language].signed} \u2066${guest.number}\u2069`
      : WORDS[language].unsigned,
    middle - 120,
    1256,
    { font: fonts.body, size: 26, max: 440, color: colors.muted },
  );
  waxSeal(ctx, details, middle + 248, 1172, 84, press);
};

/** The picture beside the link in a chat: 1200 × 630. */
export const drawWideCard = (ctx: Context, input: CardInput) => {
  const { details } = input;
  const { colors, fonts } = details;
  const { width, height } = WIDE_CARD;
  const middle = 800;
  const max = 580;
  ctx.direction = directionOf(input.language);
  ctx.clearRect(0, 0, width, height);
  backdrop(ctx, details, width, height);
  frame(ctx, details, width, height);

  picture(ctx, input, { x: 96, y: 92, width: 340, height: 446 });
  greeting(ctx, input, middle, 228, { size: 88, max: 560 });
  line(ctx, details.couple, middle, 314, {
    font: fonts.accent,
    size: 58,
    max,
    color: colors.accent,
  });
  sentence(ctx, details.invite, middle, 379, {
    font: fonts.body,
    size: 25,
    max: 540,
    color: colors.muted,
  });
  rule(ctx, middle, 428, 220, colors.accent);
  line(ctx, details.date, middle, 484, { font: fonts.heading, size: 40, max, color: colors.text });
  line(ctx, details.venue, middle, 526, {
    font: fonts.body,
    size: 28,
    max: 420,
    color: colors.text,
  });
  waxSeal(ctx, details, 436, 508, 58, 1);
};

export const cardBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The photo could not be made'));
      },
      'image/jpeg',
      0.9,
    );
  });
