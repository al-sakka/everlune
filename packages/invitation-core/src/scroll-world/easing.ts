/**
 * Named easing curves. Each is a CSS cubic-bezier so the browser can run it natively; the
 * same curve is evaluated here for sampling, previews and tests, so the TypeScript model and
 * the rendered motion agree exactly.
 */
export const EASINGS = {
  linear: [0, 0, 1, 1],
  /** Symmetric ease-in-out: camera moves that start and stop gently. */
  cinematic: [0.65, 0, 0.35, 1],
  /** Soft ease-out: reveals that arrive and settle. */
  gentle: [0.22, 0.61, 0.36, 1],
  /** Strong ease-out. */
  out: [0.16, 1, 0.3, 1],
  /** Ease-in: departures that accelerate away. */
  in: [0.55, 0, 1, 0.45],
  /** Slow in the middle: the camera lingers where a scene's copy peaks. */
  linger: [0.1, 0.55, 0.9, 0.45],
} as const satisfies Record<string, readonly [number, number, number, number]>;

export type EasingName = keyof typeof EASINGS;

export const EASING_NAMES = Object.keys(EASINGS) as [EasingName, ...EasingName[]];

export const easingCss = (name: EasingName): string =>
  name === 'linear' ? 'linear' : `cubic-bezier(${EASINGS[name].join(', ')})`;

/** Evaluates a CSS cubic-bezier timing function at `t` (0–1). */
export const cubicBezier = (x1: number, y1: number, x2: number, y2: number) => {
  const bezier = (a: number, b: number, t: number) =>
    3 * a * (1 - t) ** 2 * t + 3 * b * (1 - t) * t ** 2 + t ** 3;
  const slope = (a: number, b: number, t: number) =>
    3 * a * (1 - t) ** 2 + 6 * (b - a) * (1 - t) * t + 3 * (1 - b) * t ** 2;
  return (x: number): number => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    // Newton-Raphson on x(t) = x, falling back to bisection where the slope is flat.
    let t = x;
    for (let i = 0; i < 8; i++) {
      const error = bezier(x1, x2, t) - x;
      if (Math.abs(error) < 1e-7) return bezier(y1, y2, t);
      const d = slope(x1, x2, t);
      if (Math.abs(d) < 1e-6) break;
      t -= error / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 40; i++) {
      const value = bezier(x1, x2, t);
      if (Math.abs(value - x) < 1e-7) break;
      if (value < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return bezier(y1, y2, t);
  };
};

const evaluators = new Map<EasingName, (x: number) => number>();

export const ease = (name: EasingName, x: number): number => {
  let fn = evaluators.get(name);
  if (!fn) {
    const [x1, y1, x2, y2] = EASINGS[name];
    fn = cubicBezier(x1, y1, x2, y2);
    evaluators.set(name, fn);
  }
  return fn(x);
};
