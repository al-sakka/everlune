import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import {
  away,
  beat,
  C,
  DISPLAY,
  Frame,
  idle,
  io,
  Line,
  mix,
  out,
  Phone,
  Say,
  SCREEN,
  STAGE,
  T,
  Touch,
  Turns,
  widthOf,
  zoomMix,
} from './base';
import { Burst } from './Petals';

const PHONE_X = STAGE.x + 40;

/** The invitation everyone already knows: names, a date, nothing more. */
const PlainCard: React.FC<{ who?: readonly string[] }> = ({
  who = ['Layla', 'Omar', '12 June 2027', '6:30 in the evening', 'The Pearl Garden'],
}) => (
  <div
    style={{
      position: 'absolute',
      left: -250,
      top: -330,
      width: 500,
      height: 660,
      background: '#fff',
      borderRadius: 6,
      color: C.ink,
      fontFamily: DISPLAY,
      textAlign: 'center',
      boxShadow: '0 30px 70px rgb(43 20 36 / 0.16), 0 6px 14px rgb(43 20 36 / 0.08)',
    }}
  >
    <div style={{ position: 'absolute', inset: 20, border: '1px solid rgb(43 20 36 / 0.22)' }} />
    <div style={{ position: 'absolute', top: 150, width: '100%', fontSize: 58, lineHeight: 1.18 }}>
      {who[0]}
      <br />
      &amp;
      <br />
      {who[1]}
    </div>
    <div
      style={{
        position: 'absolute',
        top: 432,
        width: '100%',
        fontSize: 27,
        lineHeight: 1.55,
        color: C.muted,
      }}
    >
      {who[2]}
      <br />
      {who[3]}
      <br />
      {who[4]}
    </div>
  </div>
);

/** Everyone else's: the same card with other names on it. */
const OTHERS = [
  [-1, 'Noor', 'Adam', '3 May 2027', '7:00 in the evening', 'The Garden Hall'],
  [1, 'Salma', 'Karim', '18 June 2027', '8:00 in the evening', 'The Lake House'],
  [-2, 'Hana', 'Yusuf', '9 April 2027', '6:00 in the evening', 'The Old Villa'],
  [2, 'Mariam', 'Ali', '25 June 2027', '7:30 in the evening', 'The Palm Court'],
] as const;

const SIZE = 92;
const STEM = 'Want your invitation to be ';
const FIRST = 'special?';
/** The question. It starts inside its last word and pulls back. */
const Question: React.FC = () => {
  const f = useCurrentFrame();
  if (f > T.dont + 30) return null;
  const back = io(f, 10, 52);
  const s = zoomMix(back, 5.4 * (1 - 0.0022 * Math.min(f, 40)), 1);
  const reach = (widthOf(STEM, SIZE) - 0.018 * SIZE * STEM.length) / 2;
  const go = io(f, T.dont - 4, 24);
  return (
    <div
      style={{
        position: 'absolute',
        left: 960,
        top: 540,
        opacity: 1 - go,
        filter: go > 0 ? `blur(${go * 14}px)` : undefined,
        transform: `translate(${-reach * s * (1 - back)}px, ${-go * 40 + Math.sin(f / 50) * 3}px) scale(${s * (1 + 0.00012 * f)})`,
      }}
    >
      <div
        style={{
          position: 'absolute',
          transform: 'translate(-50%, -54%)',
          fontFamily: DISPLAY,
          fontSize: SIZE,
          lineHeight: 1.3,
          letterSpacing: '-0.018em',
          whiteSpace: 'pre',
          color: C.ink,
        }}
      >
        {STEM}
        <Turns
          size={SIZE}
          color={C.bordeaux}
          items={[
            { text: FIRST, at: 0 },
            { text: 'unforgettable?', at: T.second },
            { text: 'next level?', at: T.third },
          ]}
        />
      </div>
    </div>
  );
};

/** Into the seal, and out again to where the picture waits beside the words. */
const NEAR = 2.5;
const REST = 900 / 760;
export const Opening: React.FC = () => {
  const f = useCurrentFrame();
  const live = idle(f, 0.6);
  const turn = io(f, T.turn, 62) * 180;
  const front = turn < 90;
  const into = io(f, beat(16.5), T.lift - beat(16.5) - 6);
  const outOf = io(f, T.lift + 22, 84);
  const zoom = f < T.lift + 22 ? zoomMix(into, 1, NEAR) : zoomMix(outOf, NEAR, REST);
  const rise = out(f, T.dont + 6, 84);
  const h = 760;
  // The film inside the phone: the sealed envelope, the letter, the first page.
  // (The page's own white pause between the letter and the first page is played faster.)
  const t = f - T.press;
  const i =
    f < T.press ? 0 : 6 + t + Math.max(0, Math.min(14, t - 122)) * 3.2 - 0.6 * Math.max(0, t - 150);
  // Sideways: the phone turns, and the page inside it turns to stay upright and becomes wide.
  const r = io(f, T.rotate, 70);
  const grow = io(f, T.rotate + 8, 74);
  const s = zoomMix(grow, REST, (1080 / (h * SCREEN)) * 1.12);
  const wide = Math.min(1, (h * s) / 1920) / s;
  const swap = io(f, T.rotate + 12, 34);
  const x = mix(grow, mix(outOf, 960, PHONE_X), 960);
  const y = mix(outOf, mix(into, 670, 500), 540);
  const lean = mix(rise, 46, 9) * (1 - io(f, T.turn, 80));
  return (
    <AbsoluteFill style={{ background: C.pearl, overflow: 'hidden' }}>
      <Question />
      {f >= T.dont && (
        <AbsoluteFill style={{ perspective: 2000, perspectiveOrigin: '50% 40%' }}>
          {f < T.turn + 90 &&
            OTHERS.map(([k, ...who], n) => {
              const come = out(f, T.dont + 6 + Math.abs(k) * 7, 84);
              const go = away(f, T.turn - 8 + n * 5, 54);
              if (go === 1) return null;
              const l = idle(f, n * 1.9);
              return (
                <div
                  key={k}
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    transform: `translate(${960 + k * 570 + l.x}px, ${670 + (1 - come) * 1000 + go * 900 + l.y}px) rotateX(${mix(come, 46, 9) + go * 40}deg) rotateZ(${l.r + k * go * 9}deg)`,
                  }}
                >
                  <PlainCard who={who} />
                </div>
              );
            })}
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transform: `translate(${x + live.x * (1 - r)}px, ${y + live.y * (1 - r) + (1 - rise) * 1000}px) scale(${f < T.rotate ? zoom : s}) rotateX(${lean}deg) rotateY(${front ? turn : turn - 180}deg) rotateZ(${live.r * (1 - r) - r * 90}deg)`,
            }}
          >
            {front ? (
              <PlainCard />
            ) : (
              <Phone h={h} status={r < 0.02}>
                <Frame dir="open" i={i} max={259} />
                {f >= T.rotate && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      width: 1920,
                      height: 1080,
                      opacity: swap,
                      transform: `translate(-50%,-50%) rotate(90deg) scale(${wide})`,
                    }}
                  >
                    <Frame dir="film" i={f - T.portrait + 380} max={413} />
                  </div>
                )}
                {f < T.rotate && (
                  <div style={{ position: 'absolute', left: '50%', top: '50%' }}>
                    <div style={{ transform: 'scale(0.42)' }}>
                      <Touch x={0} y={62} at={T.press} size={120} />
                    </div>
                  </div>
                )}
              </Phone>
            )}
          </div>
        </AbsoluteFill>
      )}
      <Burst
        at={T.lift - 2}
        x={960}
        y={500 + 26 * NEAR}
        n={250}
        power={44}
        life={125}
        seed="seal"
        up={0.12}
      />
      {[
        ["Then don't send an invitation", T.dont + 14, T.turn - 6],
        ['Tell a story', T.turn + 16, beat(16.5) + 6],
      ].map(([text, a, b]) => (
        <div
          key={text}
          style={{ position: 'absolute', left: 0, right: 0, top: 104, textAlign: 'center' }}
        >
          <Line text={text as string} at={a as number} leave={b as number} size={100} />
        </div>
      ))}
      <Say text="It opens like a letter" at={T.lift + 74} leave={T.plays - 8} />
      <Say text="and plays like a film" at={T.plays + 12} leave={T.rotate - 2} />
    </AbsoluteFill>
  );
};
