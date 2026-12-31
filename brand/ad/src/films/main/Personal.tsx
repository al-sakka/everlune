import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { away, C, clamp, Frame, idle, io, Line, mix, out, path, Phone, Pic, T } from './base';
import { Crop, PHONE_AT, Pointer, PRESS } from './Editor';
import measured from './personal.json';

/** This scene's clock. */
export const CARD = {
  type: T.card + 66,
  per: 5,
  sign: T.card + 178,
  signed: T.card + 302,
  create: T.card + 366,
  seal: T.card + 378,
};
/** Where the card rests; the next scene picks it up from here. */
export const CARD_AT = { x: 1386, y: 540, w: 712 };

/** The guest's photo, as the app draws it. */
export const Card: React.FC<{
  name: string;
  w: number;
  lift?: number;
  over?: string;
  mixIn?: number;
}> = ({ name, w, lift = 1, over, mixIn = 0 }) => (
  <div
    style={{
      position: 'relative',
      width: w,
      height: w * 1.25,
      borderRadius: w * 0.012,
      overflow: 'hidden',
      boxShadow: `0 ${34 * lift}px ${80 * lift}px rgb(43 20 36 / ${0.24 * lift}), 0 ${6 * lift}px ${16 * lift}px rgb(43 20 36 / ${0.1 * lift})`,
    }}
  >
    <Pic src={`personal/${name}.jpg`} style={{ inset: 0, width: '100%', height: '100%' }} />
    {over && (
      <Pic
        src={`personal/${over}.jpg`}
        style={{ inset: 0, width: '100%', height: '100%', opacity: mixIn }}
      />
    )}
  </div>
);

const pad = (n: number) => String(n).padStart(4, '0');
const K = 1.42;
const LEFT = 154;
const [fx, fy, fw, fh] = measured.form;
const [sx, sy, sw, sh] = measured.padCard;
const FORM_Y = 610;
const PAD_Y = 640;
/** A place in the signing panel, on the film's frame. */
const onPad = (x: number, y: number) =>
  [LEFT + (x - sx) * K, PAD_Y + (y - sy - sh / 2) * K] as const;
const onForm = (x: number, y: number) =>
  [LEFT + (x - fx) * K, FORM_Y + (y - fy - fh / 2) * K] as const;

export const Personal: React.FC = () => {
  const f = useCurrentFrame();
  const live = idle(f, 4);
  // The phone turns over, as the plain card did at the start: its other side is a card for one guest.
  const go = io(f, T.card - 2, 64);
  const turn = go * 180;
  const settle = io(f, T.card + 60, 40);
  const typed = clamp(Math.floor((f - CARD.type) / CARD.per), 0, 10);
  const drawn = clamp(Math.floor(((f - CARD.sign) / 108) * 60), 0, 60);
  const sealing = clamp(f - CARD.seal, 0, 33);
  // Down to the seal as it lands, and back to rest for the next scene.
  const near = path(f, [
    [CARD.create - 14, 0],
    [CARD.seal + 12, 1],
    [CARD.seal + 30, 1],
    [T.send, 0],
  ]);
  const z = 1 + 0.42 * near;
  const w = CARD_AT.w * z;
  const cx =
    mix(go, PHONE_AT.x, CARD_AT.x) -
    near * 0.14 * w * 0.55 +
    live.x * settle * (1 - io(f, T.send - 40, 40));
  const cy =
    mix(go, PHONE_AT.y, CARD_AT.y) -
    near * 0.34 * w * 0.9 +
    live.y * settle * (1 - io(f, T.send - 40, 40));

  // The left side: the name, then the pen, then the button.
  const column = path(f, [
    [CARD.type + 58, 0],
    [CARD.sign - 8, 1],
    [CARD.signed + 4, 1],
    [CARD.signed + 40, 2],
  ]);
  const enter = out(f, T.card + 24, 56);
  const leave = away(f, CARD.create + 6, 30);
  const [ux, uy] = onPad(measured.use[0] + 85, measured.use[1] + 26);
  const [bx, by] = onForm(measured.create[0] + 300, measured.create[1] + 28);
  const pen = measured.pen[clamp(drawn - 1, 0, measured.pen.length - 1)];
  const [nx, ny] = onPad(pen[0], pen[1]);
  const panel = (i: number, node: React.ReactNode) =>
    Math.abs(column - i) < 1 && (
      <div style={{ position: 'absolute', left: 0, top: (i - column) * 1000 }}>{node}</div>
    );
  return (
    <AbsoluteFill style={{ background: C.mist, overflow: 'hidden' }}>
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translate(${-leave * 1100}px, ${(1 - enter) * 700}px)`,
        }}
      >
        {/* The panels pass under the line, never over it. */}
        <div style={{ position: 'absolute', inset: 0, clipPath: 'inset(322px 0 -800px 0)' }}>
          {panel(
            0,
            <div style={{ position: 'absolute', left: LEFT + (fw * K) / 2, top: FORM_Y }}>
              <Crop
                src={`personal/form${pad(typed)}.jpg`}
                view={[fx - 10, fy - 10, fw + 20, fh + 20]}
                k={K}
              />
            </div>,
          )}
          {panel(
            1,
            <div style={{ position: 'absolute', left: LEFT + (sw * K) / 2, top: PAD_Y }}>
              <Crop
                src={`personal/pad${pad(drawn)}.jpg`}
                view={[sx - 10, sy - 6, sw + 20, sh + 12]}
                k={K}
              />
            </div>,
          )}
          {panel(
            2,
            <div
              style={{
                position: 'absolute',
                left: LEFT + (fw * K) / 2,
                top: FORM_Y - ((fh + 20 - 246) * K) / 2,
              }}
            >
              <Crop src="personal/formSigned.jpg" view={[fx - 10, fy - 10, fw + 20, 246]} k={K} />
            </div>,
          )}
        </div>
        {f > CARD.sign - 2 && f < CARD.sign + 112 && (
          // The nib, at the end of the ink.
          <div
            style={{
              position: 'absolute',
              left: nx - 11,
              top: ny - 11,
              width: 22,
              height: 22,
              borderRadius: '50%',
              background: C.bordeaux,
              boxShadow: '0 4px 12px rgb(43 20 36 / 0.35)',
            }}
          />
        )}
        {f > CARD.sign + 108 && (
          <Pointer
            keys={[
              [CARD.sign + 108, nx, ny],
              [CARD.signed - 4, ux, uy],
              [CARD.signed + 12, ux, uy],
              [CARD.create - 8, bx, by],
              [CARD.create + 20, bx, by],
            ]}
            clicks={[CARD.signed, CARD.create]}
          />
        )}
      </div>
      <AbsoluteFill style={{ perspective: 2600 }}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transform: `translate(${cx}px, ${cy}px) translateZ(${Math.sin(Math.PI * go) * 160}px) rotateY(${turn < 90 ? turn : turn - 180}deg) rotateZ(${live.r * settle * (1 - near)}deg)`,
          }}
        >
          {turn < 90 ? (
            <Phone h={PHONE_AT.h}>
              <Frame dir="open" i={200 + (f - PRESS) / 2} max={259} />
            </Phone>
          ) : (
            <div style={{ transform: 'translate(-50%, -50%)', width: w }}>
              {f < CARD.signed ? (
                <Card name={`name${pad(typed)}`} w={w} />
              ) : f < CARD.seal ? (
                <Card name="name0010" w={w} over="signed" mixIn={io(f, CARD.signed, 18)} />
              ) : (
                <Card
                  name={`seal${pad(Math.floor(sealing))}`}
                  w={w}
                  over={`seal${pad(Math.ceil(sealing))}`}
                  mixIn={sealing % 1}
                />
              )}
            </div>
          )}
        </div>
      </AbsoluteFill>
      {[
        ['Or make one for Sara', T.card + 22, CARD.sign - 38],
        ['signed by hand', CARD.sign - 10, CARD.signed + 2],
        ['sealed with love', CARD.signed + 28, T.send - 22],
      ].map(([text, a, b]) => (
        <div key={text} style={{ position: 'absolute', left: LEFT, top: 190 }}>
          <Line text={text as string} at={a as number} leave={b as number} size={84} />
        </div>
      ))}
    </AbsoluteFill>
  );
};
