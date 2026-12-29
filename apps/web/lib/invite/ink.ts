/**
 * A handwritten signature: pen strokes in a 1000 × 400 box, each a flat list of
 * `x, y, width` (width in tenths). Points rather than a picture, so it stays sharp at any size
 * and takes the ink colour of whatever it is written on.
 */
export type Ink = readonly (readonly number[])[];

export const INK_BOX = { width: 1000, height: 400 } as const;
export const INK_LIMITS = { strokes: 60, points: 2000 } as const;

interface InkPath {
  readonly width: number;
  readonly d: string;
}

/**
 * The signature as SVG path data (also `Path2D`), one path per pen width: smooth curves through
 * the points, thinner where the pen moved fast.
 */
export const inkPaths = (ink: Ink): InkPath[] => {
  const byWidth = new Map<number, string>();
  for (const stroke of ink) {
    const [x0 = 0, y0 = 0, w0 = 50] = stroke;
    const count = Math.floor(stroke.length / 3);
    let from = `M${String(x0)} ${String(y0)}`;
    let previous: number | undefined;
    const add = (raw: number, segment: string, to: string) => {
      const width = Math.round(raw / 6) * 6;
      const start = width === previous ? '' : from;
      byWidth.set(width, `${byWidth.get(width) ?? ''}${start}${segment}`);
      previous = width;
      from = `M${to}`;
    };
    if (count === 1) {
      add(w0 * 1.4, 'l.01 0', '');
      continue;
    }
    for (let i = 1; i < count; i += 1) {
      const [x = 0, y = 0, w = 50] = stroke.slice(i * 3, i * 3 + 3);
      if (i === count - 1) {
        add(w, `L${String(x)} ${String(y)}`, '');
      } else {
        const to = `${String((x + (stroke[i * 3 + 3] ?? x)) / 2)} ${String((y + (stroke[i * 3 + 4] ?? y)) / 2)}`;
        add(w, `Q${String(x)} ${String(y)} ${to}`, to);
      }
    }
  }
  return [...byWidth].map(([width, d]) => ({ width: width / 10, d }));
};

/** The part of the box the signature covers, with room for the pen's width. */
export const inkBounds = (ink: Ink) => {
  const xs = ink.flatMap((stroke) => stroke.filter((_, i) => i % 3 === 0));
  const ys = ink.flatMap((stroke) => stroke.filter((_, i) => i % 3 === 1));
  const x = Math.min(...xs) - 6;
  const y = Math.min(...ys) - 6;
  return { x, y, width: Math.max(...xs) + 6 - x, height: Math.max(...ys) + 6 - y };
};
