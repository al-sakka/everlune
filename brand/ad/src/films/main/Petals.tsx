// The film's own weather. Petals burst from the broken seal, come back when a guest says yes, and at the end
// they gather into the moon of the logo. Every petal's place is a pure function of the frame.
import React from 'react';
import { AbsoluteFill, random, useCurrentFrame } from 'remotion';
import { clamp, io, mix } from './base';

const TINTS = [
  ['#8e2c56', '#5e1536'],
  ['#c9728f', '#97405f'],
  ['#e6b0bf', '#c57f95'],
  ['#f3e0c0', '#cda56a'],
] as const;
const BLURS = [0, 3, 9];
const S = 96;
let sprites: HTMLCanvasElement[][] | null = null;
/** One petal per tint and focus, drawn once. */
const makeSprites = () =>
  TINTS.map(([light, dark]) =>
    BLURS.map((blur) => {
      const c = document.createElement('canvas');
      c.width = c.height = S * 2;
      const g = c.getContext('2d')!;
      g.translate(S, S);
      if (blur) g.filter = `blur(${blur}px)`;
      const fill = g.createLinearGradient(-20, -56, 26, 56);
      fill.addColorStop(0, light);
      fill.addColorStop(1, dark);
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(0, 58);
      g.bezierCurveTo(-46, 26, -44, -44, -10, -56);
      g.quadraticCurveTo(0, -46, 9, -57);
      g.bezierCurveTo(46, -42, 44, 28, 0, 58);
      g.fill();
      // The fold that catches the light.
      const fold = g.createLinearGradient(-30, 0, 30, 0);
      fold.addColorStop(0, 'rgba(255,255,255,0.32)');
      fold.addColorStop(0.5, 'rgba(255,255,255,0)');
      fold.addColorStop(1, 'rgba(40,8,24,0.16)');
      g.fillStyle = fold;
      g.fill();
      return c;
    }),
  );

type Draw = (g: CanvasRenderingContext2D, f: number) => void;
const petal = (
  g: CanvasRenderingContext2D,
  tint: number,
  blur: number,
  x: number,
  y: number,
  size: number,
  turn: number,
  flip: number,
  alpha: number,
) => {
  if (alpha <= 0.004 || size < 0.3) return;
  g.save();
  g.globalAlpha = alpha;
  g.translate(x, y);
  g.rotate(turn);
  // A petal turning over: it narrows, never to nothing.
  g.scale(1, 0.28 + 0.72 * Math.abs(Math.cos(flip)));
  const s = size * 1.6;
  g.drawImage(sprites![tint][blur], -s / 2, -s / 2, s, s);
  g.restore();
};

const Field: React.FC<{ draw: Draw }> = ({ draw }) => {
  const f = useCurrentFrame();
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useLayoutEffect(() => {
    sprites ??= makeSprites();
    const g = ref.current!.getContext('2d')!;
    g.clearRect(0, 0, 1920, 1080);
    draw(g, f);
  });
  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <canvas ref={ref} width={1920} height={1080} style={{ width: 1920, height: 1080 }} />
    </AbsoluteFill>
  );
};

/** Petals thrown from a point, slowed by the air, then drifting down past the lens. */
export const Burst: React.FC<{
  at: number;
  x: number;
  y: number;
  n: number;
  power: number;
  life: number;
  seed: string;
  up?: number;
}> = ({ at, x, y, n, power, life, seed, up = 0 }) => {
  const f = useCurrentFrame();
  if (f < at || f > at + life * 1.25) return null;
  return (
    <Field
      draw={(g, now) => {
        for (let i = 0; i < n; i++) {
          const r = (k: string) => random(`${seed}-${k}-${i}`);
          const t = now - at - r('late') * 9;
          if (t < 0) continue;
          const angle = r('a') * Math.PI * 2;
          const speed = power * (0.18 + 0.82 * Math.pow(r('v'), 0.8));
          const reach = (1 - Math.exp(-t * 0.045)) / 0.045;
          const near = r('z') > 0.93 ? 2 : r('z') > 0.78 ? 1 : 0;
          const grow = 1 + reach * (0.02 + 0.05 * near);
          const sway = Math.sin(t / (26 + 20 * r('s')) + r('p') * 6.3) * Math.min(46, t * 0.6);
          const own = life * (0.7 + 0.5 * r('l'));
          petal(
            g,
            [0, 0, 1, 1, 1, 2, 2, 3][Math.floor(r('c') * 8)],
            near,
            x + Math.cos(angle) * speed * reach * 1.35 + sway,
            y + (Math.sin(angle) - up) * speed * reach + 0.0085 * t * t * (0.5 + r('g')),
            (15 + 30 * r('w') ** 2) * grow * Math.min(1, 0.25 + t / 14),
            r('r') * 6.3 + (r('q') - 0.5) * 0.075 * (t + reach),
            r('p') * 3.1 + t * (0.035 + 0.05 * r('k')),
            Math.min(1, t / 4) * (1 - io(now, at + own * 0.6, own * 0.4)) * (near === 2 ? 0.85 : 1),
          );
        }
      }}
    />
  );
};

/** Petals drawn in from every side to the shape of the crescent. `moon` gives its centre and unit. */
export const Gather: React.FC<{
  from: number;
  to: number;
  gone: number;
  x: number;
  y: number;
  u: number;
  shade: readonly [number, number];
  n: number;
}> = ({ from, to, gone, x, y, u, shade, n }) => {
  const f = useCurrentFrame();
  const seats = React.useMemo(() => {
    const out: [number, number][] = [];
    for (let k = 0; out.length < n; k++) {
      const a = random(`ga${k}`) * Math.PI * 2;
      const d = 8.3 * Math.sqrt(random(`gd${k}`));
      const px = Math.cos(a) * d;
      const py = Math.sin(a) * d;
      if (Math.hypot(px - shade[0], py - shade[1]) > 9.8) out.push([px, py]);
    }
    return out;
  }, [n, shade]);
  if (f < from || f > gone + 40) return null;
  return (
    <Field
      draw={(g, now) => {
        for (let i = 0; i < n; i++) {
          const r = (k: string) => random(`g-${k}-${i}`);
          const start = from + r('d') * (to - from) * 0.42;
          const dur = (to - from) * 0.58;
          const p = io(now, start, dur);
          if (now < start) continue;
          const [sx, sy] = seats[i];
          const a1 = Math.atan2(sy, sx);
          const d1 = Math.hypot(sx, sy) * u;
          // From anywhere on the ring, and a third of a turn on the way in.
          const a = a1 + (1 - p * p) * (2 + (r('t') - 0.5) * Math.PI * 2);
          const d = mix(p, 1180 + 420 * r('o'), d1);
          const near = p < 0.55 && r('z') > 0.86 ? 1 : 0;
          const tint = p > 0.3 + 0.55 * r('c') ? 3 : [0, 1, 2][Math.floor(r('b') * 3)];
          petal(
            g,
            tint,
            near,
            x + Math.cos(a) * d * mix(p, 1.25, 1),
            y + Math.sin(a) * d * mix(p, 0.8, 1),
            mix(p, 34 + 26 * r('w'), 20 + 8 * r('w')),
            r('r') * 6.3 + (1 - p) * 5,
            r('f') * 3 + (now - from) * 0.05 * (1 - p * 0.8),
            clamp((now - start) / 10) * (1 - io(now, gone, 14)),
          );
        }
      }}
    />
  );
};

/** The last few petals, falling slowly on either side of the name for as long as it is held. */
export const Drift: React.FC<{ from: number }> = ({ from }) => {
  const f = useCurrentFrame();
  if (f < from) return null;
  return (
    <Field
      draw={(g, now) => {
        const t = now - from;
        for (let i = 0; i < 34; i++) {
          const r = (k: string) => random(`d-${k}-${i}`);
          const near = r('z') > 0.86 ? 2 : r('z') > 0.6 ? 1 : 0;
          const size = [16, 30, 74][near] * (0.75 + 0.5 * r('w'));
          const fall = [0.75, 1.15, 1.9][near] * (0.85 + 0.3 * r('v'));
          const side = i % 2 ? 1920 - 470 * r('x') : 470 * r('x');
          petal(
            g,
            [0, 1, 1, 2, 2, 3][Math.floor(r('c') * 6)],
            near,
            side + Math.sin(t / (60 + 40 * r('s')) + r('p') * 6.3) * 34,
            ((r('y') * 1280 + t * fall) % 1280) - 100,
            size,
            r('r') * 6.3 + t * 0.006 * (r('q') - 0.5),
            r('p') * 3.1 + t * (0.012 + 0.014 * r('k')),
            io(t, r('l') * 50, 80) * (near === 2 ? 0.5 : 0.8),
          );
        }
      }}
    />
  );
};
