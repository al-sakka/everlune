import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import {
  away,
  beat,
  C,
  clamp,
  Frame,
  idle,
  io,
  mix,
  Moving,
  out,
  path,
  Phone,
  Pic,
  SANS,
  Say,
  Stand,
  T,
} from './base';

/** A window onto a capture of the app: `view` is the part shown, in the page's own pixels. */
export const Crop: React.FC<{
  src: string;
  view: readonly [number, number, number, number];
  k: number;
  radius?: number;
  style?: React.CSSProperties;
}> = ({ src, view: [x, y, w, h], k, radius = 0, style }) => (
  <div
    style={{
      position: 'absolute',
      left: (-w * k) / 2,
      top: (-h * k) / 2,
      width: w * k,
      height: h * k,
      overflow: 'hidden',
      borderRadius: radius,
      ...style,
    }}
  >
    <Pic
      src={src}
      style={{ left: 0, top: 0, width: 1280 * k, transform: `translate(${-x * k}px, ${-y * k}px)` }}
    />
  </div>
);

export const Pointer: React.FC<{
  keys: readonly (readonly [number, number, number])[];
  clicks: readonly number[];
}> = ({ keys, clicks }) => {
  const f = useCurrentFrame();
  const x = path(
    f,
    keys.map(([a, b]) => [a, b] as const),
  );
  const y = path(
    f - 2,
    keys.map(([a, , b]) => [a, b] as const),
  );
  const press = clicks.reduce((v, c) => v + Math.sin(Math.PI * clamp((f - c + 5) / 13)), 0);
  return (
    <svg
      viewBox="0 0 24 24"
      width={62}
      height={62}
      style={{
        position: 'absolute',
        left: x - 13,
        top: y - 8,
        transformOrigin: '20% 14%',
        transform: `scale(${1 - 0.16 * press})`,
        filter: 'drop-shadow(0 5px 7px rgb(43 20 36 / 0.32))',
      }}
    >
      <path
        d="M5 3.2 19.2 12.6l-6.5 1.1-3.6 5.7Z"
        fill="#1d1019"
        stroke="#fff"
        strokeWidth={1.5}
        strokeLinejoin="round"
      />
    </svg>
  );
};

const PER = 4.4; // frames a key: about 14 characters a second
export const KEYS_A = T.editor + 40;
export const KEYS_B = KEYS_A + 12 * PER + 34;
/** The two cards of the editor's first step, in the page's own pixels. */
const BRIDE = [356, 211, 340, 352] as const;
const GROOM = [718, 211, 340, 352] as const;
const Names: React.FC = () => {
  const f = useCurrentFrame();
  const a = clamp(Math.floor((f - KEYS_A) / PER), 0, 12);
  const b = clamp(Math.floor((f - KEYS_B) / PER), 0, 11);
  // Her card is written, turns over, and his is on the other side.
  const turn = io(f, KEYS_B - 40, 44) * 180;
  const her = turn < 90;
  // Her card grows by a line once her family name is known, as it does in the app.
  const tall = mix(io(f, KEYS_A + 7 * PER, 18), 329, 352);
  return (
    <Stand at={T.editor - 6} x={1390}>
      <div
        style={{
          transform: `perspective(2200px) rotateY(${her ? turn : turn - 180}deg) translateY(${her ? ((tall - 352) / 2) * 2.25 : 0}px)`,
        }}
      >
        <Crop
          src={
            her
              ? `editor/a${String(a).padStart(2, '0')}.jpg`
              : `editor/b${String(b).padStart(2, '0')}.jpg`
          }
          view={her ? [BRIDE[0], BRIDE[1], BRIDE[2], tall] : GROOM}
          k={2.25}
          radius={44}
          style={{ boxShadow: '0 40px 90px rgb(43 20 36 / 0.16)' }}
        />
      </div>
    </Stand>
  );
};

const LOOK_K = 1.48;
const Looks: React.FC = () => {
  const f = useCurrentFrame();
  const pickA = T.look + 42;
  const pickB = T.look + 104;
  const y = path(f, [
    [T.look - 10, 416],
    [T.look + 52, 416],
    [T.look + 92, 62], // just under the page's header
    [T.publish, 62],
  ]);
  const view = [372, y, 684, 384] as const;
  const at = (cx: number, cy: number, top: number) =>
    [(cx - 372 - 342) * LOOK_K, (cy - top - 192) * LOOK_K] as const;
  const [ax, ay] = at(715, 590, 416);
  const [bx, by] = at(500, 215, 62);
  return (
    <Stand at={T.look - 16}>
      <Crop
        src={`editor/look${f < pickA ? 2 : f < pickB ? 3 : 4}.jpg`}
        view={view}
        k={LOOK_K}
        radius={34}
        style={{ boxShadow: '0 40px 90px rgb(43 20 36 / 0.16)' }}
      />
      <Pointer
        keys={[
          [T.look + 4, 420, 420],
          [pickA - 6, ax, ay],
          [pickA + 12, ax, ay],
          [pickB - 6, bx, by],
        ]}
        clicks={[pickA, pickB]}
      />
    </Stand>
  );
};

export const PRESS = beat(87);
/** The phone at the end of this scene and through the next. */
export const PHONE_AT = { h: 900, x: 1370, y: 540 };
const Publish: React.FC = () => {
  const f = useCurrentFrame();
  const press = Math.sin(Math.PI * clamp((f - PRESS + 5) / 14));
  // The button itself becomes the link.
  const g = io(f, PRESS + 6, 42);
  const w = mix(g, 600, 740);
  const h = mix(g, 118, 108);
  const roll = io(f, PRESS + 6, 34);
  const go = away(f, T.card - 24, 26);
  const live = idle(f, 1);
  const up = out(f, PRESS + 12, 70);
  return (
    <>
      {/* It is live: the invitation they just made, on the phone the next scene continues with. */}
      <div style={{ position: 'absolute', left: PHONE_AT.x, top: PHONE_AT.y + (1 - up) * 1080 }}>
        <Phone h={PHONE_AT.h}>
          <Frame dir="open" i={200 + (f - PRESS) / 2} max={259} />
        </Phone>
      </div>
      <div
        style={{
          position: 'absolute',
          left: PHONE_AT.x,
          top: mix(io(f, PRESS + 10, 60), 540, 800),
          width: w,
          height: h,
          borderRadius: 80,
          overflow: 'hidden',
          fontFamily: SANS,
          fontSize: mix(g, 44, 38),
          fontWeight: 500,
          textAlign: 'center',
          lineHeight: `${h}px`,
          background: '#fff',
          boxShadow: `inset 0 0 0 200px rgb(122 31 71 / ${1 - g}), 0 ${20 + 14 * g}px ${50 + 20 * g}px rgb(43 20 36 / 0.2)`,
          transform: `translate(-50%, -50%) translate(${live.x}px, ${live.y + go * 460}px) scale(${1 - 0.05 * press})`,
        }}
      >
        {[
          ['Publish invitation', '#fff', roll, 0],
          ['everlune.me/i/layla-and-omar', C.bordeaux, 1 - roll, 1],
        ].map(([text, color, gone, way]) => (
          <div
            key={text}
            style={{
              position: 'absolute',
              inset: 0,
              color: color as string,
              opacity: 1 - (gone as number),
              filter: `blur(${(gone as number) * 9}px)`,
              transform: `translateY(${(way ? 1 : -1) * (gone as number) * 46}%)`,
            }}
          >
            {text}
          </div>
        ))}
      </div>
      {f < PRESS + 50 && (
        <Pointer
          keys={[
            [T.publish - 4, 1720, 1000],
            [PRESS - 8, 1500, 560],
            [PRESS + 8, 1500, 560],
            [PRESS + 48, 1800, 1140],
          ]}
          clicks={[PRESS]}
        />
      )}
    </>
  );
};

/** One room, three things on its wall: the camera travels down past them while the words stay put. */
const pan = (f: number) =>
  path(f, [
    [T.look - 22, 0],
    [T.look + 20, 1],
    [T.publish - 22, 1],
    [T.publish + 20, 2],
  ]);
export const Editor: React.FC = () => {
  const f = useCurrentFrame();
  const at = pan(f);
  return (
    <AbsoluteFill style={{ background: C.mist, overflow: 'hidden' }}>
      <Moving id="editor-pan" v={(pan(f + 0.5) - pan(f - 0.5)) * 1080}>
        {[Names, Looks, Publish].map((Part, i) =>
          Math.abs(at - i) < 1 ? (
            <AbsoluteFill key={i} style={{ transform: `translateY(${(i - at) * 1080}px)` }}>
              <Part />
            </AbsoluteFill>
          ) : null,
        )}
      </Moving>
      <Say text="Start with two names" at={T.editor + 12} leave={T.look - 20} />
      <Say text="pick how it feels" at={T.look + 4} leave={T.publish - 20} />
      <Say text="and share one link" at={T.publish + 4} leave={T.card - 18} />
    </AbsoluteFill>
  );
};
