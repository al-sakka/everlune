import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { C, Frame, idle, io, Line, mix, out, Pic, T } from './base';

const W = 1000;
const H = 750;
/** Where the portrait sits in the invitation's "Our story" page (measured in the capture). */
export const SEAT = { x: 576, y: 594, w: 574 };
/** In Floral the photo has a wide paper border: this is the picture itself. */
const FLORAL = { x: 575.2, y: 551.3, w: 472.3, turn: -2.06, h: 332.2 };
/** How much of the picture's height that page crops off, above and below. */
const TRIM = (H - (FLORAL.h * W) / FLORAL.w) / 2;

const Mat: React.FC<{ children: React.ReactNode; style?: React.CSSProperties; r?: string }> = ({
  children,
  style,
  r = '4px',
}) => (
  <div
    style={{
      position: 'absolute',
      overflow: 'hidden',
      borderRadius: r,
      backfaceVisibility: 'hidden',
      ...style,
    }}
  >
    {children}
  </div>
);

/** Half of the portrait on one side, the childhood photo it came from on the other. */
const Half: React.FC<{ side: -1 | 1; flip: number; apart: number; trim: number }> = ({
  side,
  flip,
  apart,
  trim,
}) => {
  const f = useCurrentFrame();
  const live = idle(f, side * 1.3);
  const left = side < 0;
  const wide = 560;
  return (
    <div
      style={{
        position: 'absolute',
        left: (side * W) / 4,
        top: 0,
        transformStyle: 'preserve-3d',
        transform: `translate3d(${side * apart * 105 + live.x * apart}px, ${live.y * apart}px, ${Math.sin(Math.PI * flip) * 180}px) rotateZ(${side * apart * 2.4}deg) rotateY(${side * flip * 180}deg)`,
      }}
    >
      <Mat
        style={{
          left: -W / 4,
          top: -H / 2 + trim,
          width: W / 2 + (apart ? 0 : 0.6),
          height: H - 2 * trim,
        }}
        r={left ? '6px 0 0 6px' : '0 6px 6px 0'}
      >
        <Pic
          src="childhood-together-seed7.webp"
          style={{ left: left ? 0 : -W / 2, top: -trim, width: W, height: H }}
        />
      </Mat>
      <Mat
        style={{
          left: -wide / 2,
          top: -H / 2,
          width: wide,
          height: H,
          transform: 'rotateY(180deg)',
          boxShadow: '0 30px 70px rgb(43 20 36 / 0.22)',
        }}
        r="6px"
      >
        <Pic
          src={left ? 'childhood-her.jpg' : 'childhood-him.jpg'}
          style={{
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: left ? '50% 40%' : '50% 60%',
          }}
        />
      </Mat>
    </div>
  );
};

export const Portrait: React.FC = () => {
  const f = useCurrentFrame();
  const lift = io(f, T.portrait, 62);
  const land = io(f, T.designs - 62, 56);
  const at = lift * (1 - land);
  const live = idle(f, 2);
  const flipOf = (d: number) => io(f, T.split + d, 62) - io(f, T.join + d, 62);
  const apart = io(f, T.split - 4, 62) - io(f, T.join + 22, 56);
  const s = mix(at, FLORAL.w / W, 0.94);
  // The page is left behind through a full moon opening round the photo, and comes back the same way.
  const R =
    f < T.join + 40 ? io(f, T.portrait + 4, 64) * 1700 : (1 - io(f, T.designs - 58, 54)) * 1700;
  const cx = mix(at, FLORAL.x, 960);
  const cy = mix(at, FLORAL.y, 455);
  return (
    <AbsoluteFill style={{ background: C.pearl }}>
      {f < T.join + 40 ? (
        <Frame dir="film" i={380 + (f - T.portrait)} max={413} />
      ) : (
        <Frame dir="story-floral" i={f - T.designs + 39} max={39} />
      )}
      <AbsoluteFill
        style={{ background: C.pearl, clipPath: `circle(${R}px at ${SEAT.x}px ${SEAT.y}px)` }}
      />
      <AbsoluteFill style={{ perspective: 2600 }}>
        <div
          style={{
            position: 'absolute',
            left: cx,
            top: cy,
            transformStyle: 'preserve-3d',
            transform: `translate(${live.x * at}px, ${live.y * at}px) scale(${s}) rotateZ(${mix(at, FLORAL.turn, 0)}deg)`,
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: -W / 2,
              top: -H / 2,
              width: W,
              height: H,
              borderRadius: 6,
              boxShadow: `0 36px 80px rgb(43 20 36 / ${0.26 * at * (1 - Math.min(1, apart * 4))})`,
            }}
          />
          <Half side={-1} flip={flipOf(0)} apart={apart} trim={TRIM * (1 - at)} />
          <Half side={1} flip={flipOf(9)} apart={apart} trim={TRIM * (1 - at)} />
        </div>
      </AbsoluteFill>
      {[
        ['This photo was never taken', T.portrait + 44, T.split - 8],
        ["They hadn't even met yet", T.split + 32, T.join - 6],
        ['So we introduced them early', T.join + 32, T.designs - 62],
      ].map(([text, a, b]) => (
        <div
          key={text}
          style={{ position: 'absolute', left: 0, right: 0, top: 872, textAlign: 'center' }}
        >
          <Line text={text as string} at={a as number} leave={b as number} size={88} />
        </div>
      ))}
    </AbsoluteFill>
  );
};
