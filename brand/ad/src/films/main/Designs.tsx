import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { away, beat, C, DISPLAY, Frame, io, mix, out, lin, Line, T } from './base';
import { SEAT } from './Portrait';

const ALL = [
  { id: 'floral', name: 'Floral', box: [286.8, 332.7, 578.4, 522.5] },
  { id: 'celestial', name: 'Celestial', box: [291.4, 383.2, 569.2, 421.6] },
  { id: 'deco', name: 'Deco', box: [301.5, 334.9, 549, 496.6] },
  { id: 'andalus', name: 'Andalus', box: [286.6, 311.6, 578.9, 499.9] },
  { id: 'pearl', name: 'Pearl', box: [332.1, 375.6, 484.5, 350.4] },
  { id: 'voyage', name: 'Voyage', box: [282.7, 338.2, 586.6, 490] },
  { id: 'dunes', name: 'Dunes', box: [284.1, 330.1, 583.9, 506.3] },
];

/** The designs the photo passes through, each opening round it like a moon. */
const PASS = [1, 3, 5];
const passAt = (k: number) => T.designs + beat(k * 2);
const World: React.FC<{ k: number }> = ({ k }) => {
  const f = useCurrentFrame();
  const start = passAt(k);
  if (f < start) return null;
  const d = ALL[PASS[k]];
  const [x, y, w, h] = d.box;
  const open = io(f, start, 58);
  const s = Math.max(1.03, SEAT.w / w) * (1 + 0.03 * lin(f, start, 200));
  const px = x + w / 2;
  const py = y + h / 2;
  const R = open * 1500;
  return (
    <>
      <AbsoluteFill style={{ clipPath: `circle(${R}px at ${SEAT.x}px ${SEAT.y}px)` }}>
        <AbsoluteFill
          style={{
            transformOrigin: `${px}px ${py}px`,
            transform: `translate(${(SEAT.x - px) * 0.6}px, ${(SEAT.y - py) * 0.6}px) scale(${s})`,
          }}
        >
          <Frame dir={'story-' + d.id} i={(f - start) * 0.6 + 4} max={39} />
        </AbsoluteFill>
      </AbsoluteFill>
      {open < 1 && (
        <div
          style={{
            position: 'absolute',
            left: SEAT.x - R,
            top: SEAT.y - R,
            width: 2 * R,
            height: 2 * R,
            borderRadius: '50%',
            border: `2px solid ${C.champagne}`,
          }}
        />
      )}
    </>
  );
};

/** The designs as a ribbon that runs past both edges of the frame: there is always another one. */
const CW = 300;
const GAP = 38;
const CH = CW / (390 / 844);
const RIBBON = Array.from({ length: 13 }, (_, k) => k - 3);
const Wall: React.FC<{ dark: boolean }> = ({ dark }) => {
  const f = useCurrentFrame();
  const shrink = io(f, T.wall + 40, 66);
  const w = mix(shrink, 1920 / 7 + 1, CW);
  const pitch = mix(shrink, 1920 / 7, CW + GAP);
  const h = mix(shrink, 1080, CH);
  const ink = dark ? C.champagneLight : C.ink;
  // It starts to travel as it takes shape, and never stops.
  const t = Math.max(0, f - T.wall - 40);
  const drift = (1.5 * t * t) / (t + 70);
  return (
    <AbsoluteFill style={{ background: f < T.wall + 46 ? undefined : dark ? C.night : C.pearl }}>
      {RIBBON.map((i) => {
        const d = ALL[(i + 7) % 7];
        const p = io(f, T.wall + Math.min(3, Math.abs(i - 3)) * 3, 38);
        const x = 960 + (i - 3) * pitch - drift;
        if (x < -CW || x > 1920 + CW) return null;
        const float = Math.sin(f / 44 + i * 0.9) * 6 * shrink;
        const ph = Math.max(h, w / (390 / 844));
        return (
          <React.Fragment key={i}>
            <div
              style={{
                position: 'absolute',
                left: x - w / 2,
                top: mix(shrink, 540, 400) - h / 2,
                width: w,
                height: h,
                borderRadius: 34 * shrink,
                overflow: 'hidden',
                transform: `translateY(${(i % 2 ? -1 : 1) * (1 - p) * 1100 + float}px)`,
                boxShadow: dark
                  ? `0 0 0 1px rgb(230 207 166 / ${0.28 * shrink}), 0 26px 50px rgb(0 0 0 / 0.35)`
                  : `0 26px 54px rgb(43 20 36 / ${0.2 * shrink})`,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  left: '50%',
                  top: '50%',
                  height: ph + 2,
                  width: (ph + 2) * (390 / 844),
                  transform: 'translate(-50%,-50%)',
                }}
              >
                <Frame
                  dir={`wall-${d.id}${dark ? '-dark' : ''}`}
                  i={(f - T.wall) / 2.4}
                  max={129}
                />
              </div>
            </div>
            <div
              style={{
                position: 'absolute',
                left: x - 140,
                top: 748,
                width: 280,
                textAlign: 'center',
                fontFamily: DISPLAY,
                fontSize: 34,
                color: ink,
                clipPath: 'inset(0)',
              }}
            >
              <div style={{ transform: `translateY(${(1 - out(f, T.wall + 84, 46)) * 110}%)` }}>
                {d.name}
              </div>
            </div>
          </React.Fragment>
        );
      })}
      {/* The night brings its own words: the eclipse changes the sentence as it crosses it. */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 850, textAlign: 'center' }}>
        <Line
          text={dark ? 'and another for after dark' : 'A mood for every love story'}
          at={T.wall + 60}
          size={88}
          color={ink}
        />
      </div>
    </AbsoluteFill>
  );
};

export const Designs: React.FC = () => {
  const f = useCurrentFrame();
  // An eclipse: the night is a disc that crosses the day, and leaves the other side uncovering the editor.
  const R = 1330;
  const cross = io(f, T.night - 8, 78);
  const leave = io(f, T.editor - 26, 70);
  const x = mix(cross, -R - 40, 960);
  const moon = `circle(${R}px at ${x}px 540px)`;
  // What is left of the frame once the same disc, in day, has crossed it.
  const lx = mix(leave, -R - 40, 960);
  const hole = `radial-gradient(circle at ${lx}px 540px, transparent ${R - 1}px, #000 ${R}px)`;
  return (
    <AbsoluteFill style={leave > 0 ? { WebkitMaskImage: hole, maskImage: hole } : undefined}>
      {f < T.wall + 48 && PASS.map((_, k) => <World key={k} k={k} />)}
      {f >= T.wall && cross < 1 && <Wall dark={false} />}
      {cross > 0 && (
        <AbsoluteFill style={{ clipPath: moon }}>
          <Wall dark />
        </AbsoluteFill>
      )}
      {cross > 0 && cross < 1 && (
        <div
          style={{
            position: 'absolute',
            left: x - R,
            top: 540 - R,
            width: 2 * R,
            height: 2 * R,
            borderRadius: '50%',
            border: `2px solid ${C.champagne}`,
            boxShadow: `0 0 60px rgb(230 207 166 / 0.55)`,
            opacity: 1 - away(f, T.night + 40, 30),
          }}
        />
      )}
    </AbsoluteFill>
  );
};
