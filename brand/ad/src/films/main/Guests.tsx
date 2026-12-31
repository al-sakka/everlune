import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import {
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
  Say,
  T,
  Touch,
  zoomMix,
} from './base';
import { Burst } from './Petals';
import { Crop, PHONE_AT } from './Editor';
import { Card, CARD_AT } from './Personal';

const H = PHONE_AT.h;
const U = H / 844;
/** The message's picture on the chat's screen, in the page's own pixels (measured in the capture). */
const IMAGE = [14.9, 228.4, 292.9, 366.1] as const;
/** A place on the phone's screen, from its middle, given in the page's own pixels. */
const on = (x: number, y: number) => [(x - 195) * U, (y - 422) * U] as const;
export const TAPS = {
  open: T.sara - 12,
  seal: T.sara + 40,
  accept: T.reply + 34,
  more: T.reply + 56,
  send: T.reply + 72,
};

const Screen: React.FC = () => {
  const f = useCurrentFrame();
  const enter = io(f, T.sara - 6, 34);
  const pop = out(f, T.send + 30, 26);
  // The reply's own clock: every tap lands where the capture was tapped (frames 36, 56 and 70).
  const reply = path2(f, [
    [T.reply - 4, 1],
    [T.reply + 20, 34],
    [TAPS.accept, 36],
    [TAPS.more, 56],
    [TAPS.send, 70],
    [TAPS.send + 40, 140],
  ]);
  return (
    <>
      <Pic src="wa/empty.png" style={{ inset: 0, width: '100%', height: '100%' }} />
      {f >= T.send + 30 && (
        <Pic
          src="personal/chat.png"
          style={{
            inset: 0,
            width: '100%',
            height: '100%',
            transformOrigin: '4% 82%',
            transform: `scale(${mix(pop, 0.86, 1)})`,
            opacity: Math.min(1, pop * 2),
            clipPath: 'inset(26% 19% 16% 2.5%)',
          }}
        />
      )}
      {f >= T.sara - 6 && f < T.reply + 30 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translateY(${-io(f, T.reply - 12, 26) * 100}%)`,
            clipPath: `inset(${mix(enter, 78.5, 0)}% ${mix(enter, 58, 0)}% ${mix(enter, 20.5, 0)}% ${mix(enter, 40, 0)}% round ${mix(enter, 24, 0)}px)`,
          }}
        >
          <Frame dir="sara" i={f < TAPS.seal ? 0 : 2 + (f - TAPS.seal) * 1.15} max={89} />
        </div>
      )}
      {f >= T.reply - 12 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `translateY(${(1 - io(f, T.reply - 12, 26)) * 100}%)`,
          }}
        >
          <Frame dir="sheet" i={Math.min(reply, 69)} max={149} />
          {f >= TAPS.send && (
            <Frame
              dir="sheet"
              i={Math.max(reply, 72)}
              max={149}
              style={{ opacity: io(f, TAPS.send, 14) }}
            />
          )}
        </div>
      )}
    </>
  );
};
const path2 = (f: number, keys: readonly (readonly [number, number])[]) => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [a, va] = keys[i - 1];
    const [b, vb] = keys[i];
    if (f <= b) return mix((f - a) / (b - a), va, vb);
  }
  return keys[keys.length - 1][1];
};

/** The guest list, close: its "guests coming" tile, which becomes the price, and the latest replies. */
export const TILE = {
  k: 2.62,
  view: [160, 244, 324, 154] as const,
  x: 1412,
  y: 312,
  w: 324 * 2.62,
  h: 154 * 2.62,
};
const ROW = 71.5;
const ROWS = { k: TILE.w / 560, x: 160, top: 514, w: 560, y: 772 };
const STEP = 7; // frames from one reply to the next

/** The camera's way down from the phone to the list. */
const drop = (f: number) => io(f, T.guests - 18, 48);

export const Guests: React.FC = () => {
  const f = useCurrentFrame();
  const live = idle(f, 3);
  const enter = out(f, T.send, 56);
  const fly = io(f, T.send + 4, 50);
  // Close on the message first, then on the letter, then on the reply.
  const near = path(f, [
    [T.send + 6, 0],
    [T.send + 60, 1],
    [T.sara - 10, 1],
    [T.sara + 34, 0],
  ]);
  const push = drop(f);
  const close = path(f, [
    [T.sara - 4, 0],
    [T.sara + 44, 1],
    [T.reply - 14, 1],
    [T.reply + 26, 1.25],
    [T.guests - 20, 1.25],
    [T.guests, 1],
  ]);
  const z = 1 + 0.06 * close + 0.3 * near;
  const px = PHONE_AT.x + live.x;
  const py = 540 + (1 - enter) * 1080 - near * 56 + live.y;
  const [ix, iy, iw, ih] = IMAGE;
  const count = clamp((f - T.guests - 26) / STEP, 0, 10);
  const n = Math.floor(count);
  // Each reply comes in at the top and moves the others down; the list grows to four and stays there.
  const slide = f < T.guests + 26 ? 1 : n === 10 ? io(f, T.guests + 26 + 10 * STEP, 16) : count - n;
  const rows = Math.min(4, n + Math.max(slide, n ? 0 : 1));
  const taps: [readonly [number, number], number][] = [
    [on(160, 670), TAPS.open],
    [on(195, 446), TAPS.seal],
    [on(105, 338), TAPS.accept],
    [on(140, 472), TAPS.more],
    [on(195, 763), TAPS.send],
  ];
  return (
    <AbsoluteFill style={{ background: C.mist, overflow: 'hidden' }}>
      <Moving id="guests-pan" v={(drop(f + 0.5) - drop(f - 0.5)) * 1080}>
        <AbsoluteFill style={{ transform: `translateY(${-push * 1080}px)` }}>
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transform: `translate(${px}px, ${py}px) scale(${z}) rotateZ(${live.r}deg)`,
            }}
          >
            <Phone h={H} status={f > T.sara + 22}>
              <Screen />
            </Phone>
            {taps.map(([[x, y], at]) => (
              <Touch key={at} x={x} y={y} at={at} size={70} />
            ))}
          </div>
          {/* The card they just sealed is the picture in the message. */}
          {fly < 1 && (
            <div
              style={{
                position: 'absolute',
                left: mix(fly, CARD_AT.x, px + (ix + iw / 2 - 195) * U * z),
                top: mix(fly, CARD_AT.y, py + (iy + ih / 2 - 422) * U * z),
                transform: 'translate(-50%, -50%)',
              }}
            >
              <Card name="seal0033" w={zoomMix(fly, CARD_AT.w, iw * U * z)} lift={1 - fly} />
            </div>
          )}
        </AbsoluteFill>
        {push > 0 && (
          <AbsoluteFill style={{ transform: `translateY(${(1 - push) * 1080}px)` }}>
            <div style={{ position: 'absolute', left: TILE.x, top: ROWS.y }}>
              <Crop
                src={`guests/${n}.jpg`}
                view={[ROWS.x, ROWS.top + (1 - slide) * ROW, ROWS.w, rows * ROW]}
                k={ROWS.k}
                radius={34}
                style={{
                  top: -2 * ROW * ROWS.k,
                  background: '#fff',
                  boxShadow: '0 34px 80px rgb(43 20 36 / 0.12)',
                }}
              />
            </div>
            <div style={{ position: 'absolute', left: TILE.x, top: TILE.y }}>
              <Crop
                src={`guests/${n}.jpg`}
                view={TILE.view}
                k={TILE.k}
                radius={20 * TILE.k}
                style={{ boxShadow: '0 34px 80px rgb(43 20 36 / 0.24)' }}
              />
            </div>
          </AbsoluteFill>
        )}
      </Moving>
      {/* A yes: the seal's petals come back. */}
      <Burst
        at={TAPS.send + 10}
        x={PHONE_AT.x}
        y={540 + (763 - 422) * U}
        n={110}
        power={26}
        life={95}
        seed="yes"
        up={0.75}
      />
      <Say text="Straight to WhatsApp" at={T.send + 14} leave={T.sara - 14} />
      <Say text="It calls them by name" at={T.sara + 8} leave={T.reply - 14} />
      <Say text="They say yes in seconds" at={T.reply + 8} leave={T.guests - 16} />
      <Say text="and count every yes" at={T.guests + 6} />
    </AbsoluteFill>
  );
};
