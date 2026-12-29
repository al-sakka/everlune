import type { CardDetails } from '@/lib/invite/card';

/**
 * What makes a guest's photo belong to its design: the paper, the ornament on it, the border and
 * the shape of the couple's picture, as the invitation itself draws them.
 */

export type Context = CanvasRenderingContext2D;
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const channels = (hex: string) =>
  [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];

/** `amount` of `b` in `a` (both `#rrggbb`), in hex; see-through with `alpha`. */
export const mix = (a: string, b: string, amount: number, alpha = 1): string => {
  const from = channels(a);
  const to = channels(b);
  const [r, g, blue] = from.map((value, i) => Math.round(value + ((to[i] ?? 0) - value) * amount));
  const hex = `#${[r, g, blue].map((value = 0) => value.toString(16).padStart(2, '0')).join('')}`;
  return alpha === 1
    ? hex
    : `${hex}${Math.round(alpha * 255)
        .toString(16)
        .padStart(2, '0')}`;
};

const fade = (color: string, alpha: number) => mix(color, color, 0, alpha);

/** A regular polygon, or a star when `inner` is smaller than `outer`; first point up. */
export const polygon = (points: number, x: number, y: number, outer: number, inner: number) => {
  const path = new Path2D();
  const corners = inner === outer ? points : points * 2;
  for (let i = 0; i < corners; i += 1) {
    const angle = (i / corners) * Math.PI * 2 - Math.PI / 2;
    const r = inner !== outer && i % 2 ? inner : outer;
    path.lineTo(x + Math.cos(angle) * r, y + Math.sin(angle) * r);
  }
  path.closePath();
  return path;
};

/** The same "random" places on every drawing, in the margins: never behind the words. */
const scatter = (count: number, width: number, height: number) =>
  Array.from({ length: count }, (_, i) => ({
    x: ((i * 0.618034 + 0.13) % 1) * width,
    y: ((i * 0.754878 + 0.37) % 1) * height,
    size: (i * 0.569841) % 1,
  })).filter(({ x, y }) =>
    width > height
      ? x < 470 || y < 84 || y > height - 70
      : Math.abs(x - width / 2) > 400 || y < 540 || y > height - 80,
  );

// -------------------------------------------------------------------------------- ornament

const blossom = (ctx: Context, x: number, y: number, r: number, color: string, heart: string) => {
  ctx.fillStyle = color;
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
    ctx.beginPath();
    ctx.ellipse(
      x + Math.cos(angle) * r * 0.55,
      y + Math.sin(angle) * r * 0.55,
      r * 0.6,
      r * 0.42,
      angle,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.fillStyle = heart;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
};

/** A flowering branch growing from a corner of the card towards its middle. */
const branch = (ctx: Context, details: CardDetails, scale: number) => {
  const { primary, accent, background } = details.colors;
  ctx.strokeStyle = fade(primary, 0.75);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.scale(scale, scale);
  for (const [dx, dy, flip] of [
    [300, 74, 1],
    [74, 300, -1],
  ] as const) {
    ctx.beginPath();
    ctx.moveTo(40, 40);
    ctx.quadraticCurveTo(dx * 0.62, dy * 0.62, dx, dy);
    ctx.stroke();
    for (let i = 2; i < 9; i += 1) {
      const t = i / 9;
      const at = (from: number, control: number, to: number) =>
        (1 - t) ** 2 * from + 2 * t * (1 - t) * control + t ** 2 * to;
      const x = at(40, dx * 0.62, dx);
      const y = at(40, dy * 0.62, dy);
      const along = Math.atan2(dy - 40, dx - 40);
      const angle = along + (i % 2 ? 0.9 : -0.9) * flip;
      ctx.fillStyle = fade(primary, i % 2 ? 0.8 : 0.5);
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(angle) * 17, y + Math.sin(angle) * 17, 19, 7, angle, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const heart = mix(background, accent, 0.25);
  blossom(ctx, 74, 74, 40, accent, heart);
  blossom(ctx, 150, 58, 24, mix(accent, background, 0.35), heart);
  blossom(ctx, 58, 156, 27, mix(accent, background, 0.25), heart);
  blossom(ctx, 306, 74, 15, accent, heart);
  blossom(ctx, 74, 306, 15, accent, heart);
};

const wave = (
  ctx: Context,
  width: number,
  height: number,
  y: number,
  rise: number,
  turn: number,
) => {
  ctx.beginPath();
  ctx.moveTo(0, height);
  for (let x = 0; x <= width; x += 12) {
    ctx.lineTo(x, y + Math.sin((x / width) * Math.PI * 2 * 1.15 + turn) * rise);
  }
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
};

type Art = (ctx: Context, details: CardDetails, width: number, height: number) => void;

const ART: Readonly<Record<CardDetails['template'], Art>> = {
  floral: (ctx, details, width, height) => {
    for (const [x, y, turn] of [
      [0, 0, 0],
      [width, height, Math.PI],
    ] as const) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      branch(ctx, details, width > height ? 0.8 : 1);
      ctx.restore();
    }
  },

  celestial: (ctx, { colors }, width, height) => {
    const x = width > height ? 266 : width / 2;
    const y = width > height ? height / 2 : 306;
    ctx.strokeStyle = fade(colors.accent, 0.28);
    ctx.lineWidth = 1.5;
    for (const r of [264, 330, 420]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const star of scatter(110, width, height)) {
      const r = 2 + star.size * 7;
      ctx.fillStyle = fade(colors.accent, 0.25 + star.size * 0.45);
      ctx.fill(polygon(4, star.x, star.y, r, r * 0.28));
    }
  },

  deco: (ctx, { colors }, width, height) => {
    // A fan of gilt lines from the foot of the card, as on the invitation's first scene.
    ctx.strokeStyle = fade(colors.accent, 0.16);
    ctx.lineWidth = 3;
    for (let i = 1; i < 24; i += 1) {
      const angle = Math.PI + (i / 24) * Math.PI;
      ctx.beginPath();
      ctx.moveTo(width / 2 + Math.cos(angle) * 230, height + Math.sin(angle) * 230);
      ctx.lineTo(width / 2 + Math.cos(angle) * 1100, height + Math.sin(angle) * 1100);
      ctx.stroke();
    }
  },

  andalus: (ctx, { colors }, width, height) => {
    ctx.strokeStyle = fade(colors.primary, 0.13);
    ctx.lineWidth = 2;
    const step = 118;
    for (let y = 0; y <= height + step; y += step) {
      for (let x = 0; x <= width + step; x += step) {
        ctx.stroke(polygon(8, x, y, 58, 44));
        ctx.stroke(polygon(4, x + step / 2, y + step / 2, 26, 26));
      }
    }
  },

  pearl: (ctx, { colors }, width, height) => {
    ctx.fillStyle = fade(colors.primary, 0.08);
    wave(ctx, width, height, height - 190, 26, 0);
    ctx.fillStyle = fade(colors.primary, 0.1);
    wave(ctx, width, height, height - 120, 22, 2.2);
    for (const bubble of scatter(44, width, height)) {
      const r = 5 + bubble.size * 13;
      const { x, y } = bubble;
      const sheen = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r);
      sheen.addColorStop(0, fade('#ffffff', 0.75));
      sheen.addColorStop(0.6, fade(colors.accent, 0.2));
      sheen.addColorStop(1, fade(colors.primary, 0.28));
      ctx.fillStyle = sheen;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  },

  voyage: (ctx, { colors }, width, height) => {
    // Airmail: the striped edge of the envelope around plain writing paper.
    const band = 26;
    ctx.save();
    const edge = new Path2D();
    edge.rect(0, 0, width, height);
    edge.rect(band, band, width - band * 2, height - band * 2);
    ctx.clip(edge, 'evenodd');
    ctx.lineWidth = 34;
    for (let i = -height, n = 0; i < width + height; i += 72, n += 1) {
      ctx.strokeStyle = n % 2 ? colors.accent : colors.primary;
      ctx.beginPath();
      ctx.moveTo(i, height);
      ctx.lineTo(i + height, 0);
      ctx.stroke();
    }
    ctx.restore();
    // A postmark beside the stamp, where there is room for one.
    if (width > height) return;
    ctx.strokeStyle = fade(colors.primary, 0.3);
    ctx.lineWidth = 3;
    const x = width - 176;
    for (const r of [84, 66]) {
      ctx.beginPath();
      ctx.arc(x, 172, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      for (let dx = 0; dx <= 150; dx += 6) {
        ctx.lineTo(x - 220 + dx, 142 + i * 20 + Math.sin(dx / 14) * 5);
      }
      ctx.stroke();
    }
  },

  dunes: (ctx, { colors }, width, height) => {
    ctx.fillStyle = fade(colors.accent, 0.13);
    wave(ctx, width, height, height - 210, 46, 0.6);
    ctx.fillStyle = fade(colors.accent, 0.16);
    wave(ctx, width, height, height - 130, 38, 3.4);
    ctx.fillStyle = fade(colors.primary, 0.14);
    wave(ctx, width, height, height - 62, 24, 1.4);
  },
};

export const backdrop: Art = (ctx, details, width, height) => {
  const { background, surface } = details.colors;
  const paper = ctx.createLinearGradient(0, 0, 0, height);
  paper.addColorStop(0, background);
  paper.addColorStop(0.55, background);
  paper.addColorStop(1, surface);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ART[details.template](ctx, details, width, height);
  ctx.restore();
};

// ---------------------------------------------------------------------- border and photo

/** A rectangle whose corners step in twice: Deco's own frame. */
const stepped = ({ x, y, width, height }: Box, step: number) => {
  const path = new Path2D();
  const right = x + width;
  const bottom = y + height;
  const s = step;
  const d = step * 2;
  const corners: [number, number][] = [
    [x + d, y],
    [right - d, y],
    [right - d, y + s],
    [right - s, y + s],
    [right - s, y + d],
    [right, y + d],
    [right, bottom - d],
    [right - s, bottom - d],
    [right - s, bottom - s],
    [right - d, bottom - s],
    [right - d, bottom],
    [x + d, bottom],
    [x + d, bottom - s],
    [x + s, bottom - s],
    [x + s, bottom - d],
    [x, bottom - d],
    [x, y + d],
    [x + s, y + d],
    [x + s, y + s],
    [x + d, y + s],
  ];
  for (const [px, py] of corners) path.lineTo(px, py);
  path.closePath();
  return path;
};

const rounded = ({ x, y, width, height }: Box, radii: number | number[]) => {
  const path = new Path2D();
  path.roundRect(x, y, width, height, radii);
  return path;
};

const inset = ({ x, y, width, height }: Box, by: number): Box => ({
  x: x + by,
  y: y + by,
  width: width - by * 2,
  height: height - by * 2,
});

/** A pointed arch whose sides curve in, then up to the tip. */
const ogee = ({ x, y, width, height }: Box) => {
  const path = new Path2D();
  const middle = x + width / 2;
  const shoulder = y + height * 0.42;
  path.moveTo(x, y + height);
  path.lineTo(x, shoulder);
  path.bezierCurveTo(x, y + height * 0.2, middle - width * 0.14, y + height * 0.16, middle, y);
  path.bezierCurveTo(
    middle + width * 0.14,
    y + height * 0.16,
    x + width,
    y + height * 0.2,
    x + width,
    shoulder,
  );
  path.lineTo(x + width, y + height);
  path.closePath();
  return path;
};

/** The square a round photo fills: as wide as the box or, in a tall one, a little wider. */
const roundBox = ({ x, y, width, height }: Box): Box => {
  const side = Math.max(width, Math.min(height, width * 1.2));
  return { x: x + (width - side) / 2, y: y + (height - side) / 2, width: side, height: side };
};

const SHAPES: Readonly<Record<CardDetails['template'], (box: Box) => Path2D>> = {
  floral: (box) => rounded(box, [box.width / 2, box.width / 2, 0, 0]),
  celestial: (box) => rounded(roundBox(box), box.width),
  deco: (box) => stepped(box, 16),
  andalus: ogee,
  pearl: (box) => rounded(roundBox(box), box.width),
  voyage: (box) => rounded(box, 2),
  dunes: (box) => rounded(box, [6, box.width * 0.42, 6, box.width * 0.42]),
};

export const frame: Art = (ctx, { template, colors }, width, height) => {
  // The airmail stripes are the border already.
  if (template === 'voyage') return;
  const box = inset({ x: 0, y: 0, width, height }, 36);
  ctx.strokeStyle = fade(colors.accent, 0.5);
  ctx.lineWidth = 2;
  if (template === 'deco') {
    ctx.stroke(stepped(box, 20));
    ctx.stroke(stepped(inset(box, 12), 20));
    return;
  }
  if (template === 'floral') {
    // Open where the branches grow.
    const reach = width > height ? 250 : 310;
    ctx.beginPath();
    ctx.moveTo(box.x + reach, box.y);
    ctx.lineTo(box.x + box.width, box.y);
    ctx.lineTo(box.x + box.width, box.y + box.height - reach);
    ctx.moveTo(box.x + box.width - reach, box.y + box.height);
    ctx.lineTo(box.x, box.y + box.height);
    ctx.lineTo(box.x, box.y + reach);
    ctx.stroke();
    return;
  }
  ctx.stroke(rounded(box, template === 'andalus' ? 4 : 28));
};

/** Draws the photo (`paint`) inside the design's shape, with its border. */
export const photoShape = (
  ctx: Context,
  { template, colors }: CardDetails,
  box: Box,
  paint: () => void,
) => {
  ctx.save();
  if (template === 'voyage') {
    // A stamp stuck on by hand.
    const middle = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    ctx.translate(middle.x, middle.y);
    ctx.rotate(-0.045);
    ctx.translate(-middle.x, -middle.y);
    ctx.shadowColor = 'rgb(20 14 10 / 0.28)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 10;
    ctx.fillStyle = '#fffdf7';
    ctx.fill(rounded(inset(box, -18), 4));
    ctx.shadowColor = 'transparent';
  }
  const shape = SHAPES[template];
  ctx.save();
  ctx.clip(shape(box));
  if (template === 'celestial' || template === 'pearl') {
    // The circle is wider than the box: grow the photo with it.
    const circle = roundBox(box);
    const scale = Math.max(circle.width / box.width, circle.height / box.height);
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    ctx.translate(-cx, -cy);
  }
  paint();
  ctx.restore();
  if (template !== 'voyage') {
    ctx.strokeStyle = colors.background;
    ctx.lineWidth = 12;
    ctx.stroke(shape(box));
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 3;
    ctx.stroke(shape(inset(box, -8)));
  }
  ctx.restore();
};
