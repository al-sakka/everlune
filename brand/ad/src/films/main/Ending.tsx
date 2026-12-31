import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { away, C, DISPLAY, idle, io, Line, mix, out, Pic, SANS, T, widthOf, zoomMix } from './base';
import { Crop } from './Editor';
import { TILE } from './Guests';
import { Drift, Gather } from './Petals';

/** The launch price (apps/web/lib/pricing.ts): change it here if it changes there. */
const PRICE = { amount: 199, currency: 'EGP' };
const GUESTS = 58;
/** Real screens, further down the invitation: file, name, and how far down the screen its subject sits. */
const EXTRAS = [
  ['countdown', 'Countdown', 0.53],
  ['calendar', 'Calendar', 0.5],
  ['map', 'Venue map', 0.52],
  ['schedule', 'Schedule', 0.5],
  ['gallery', 'Gallery', 0.5],
  ['rsvp', 'RSVP', 0.36],
] as const;

// The logo's crescent, as what it is: a full moon (radius 8.5) with another disc (radius 9.5) across it.
const MOON = { x: 15.537, y: 12 };
const SHADE = { x: 22.728, y: 9.665 };
const SHADOW = [SHADE.x - MOON.x, SHADE.y - MOON.y] as const;

export const Ending: React.FC = () => {
  const f = useCurrentFrame();
  // The "guests coming" tile grows until it is the night.
  const g = io(f, T.price + 12, 50);
  const w = mix(g, TILE.w, 2100);
  const h = mix(g, TILE.h, 1240);
  const cx = mix(g, TILE.x, 960);
  const cy = mix(g, TILE.y, 540);
  const deep = io(f, T.price + 20, 80);
  // Its number travels to the middle and becomes the price.
  const n = Math.round(mix(io(f, T.price + 26, 54), GUESTS, PRICE.amount));
  const size = mix(g, 62 * TILE.k, 230);
  // Price and currency, centred as one, standing on one baseline.
  const numberW = widthOf(String(PRICE.amount), 230, SANS, 700) - 0.035 * 230 * 3;
  const moneyW = widthOf(PRICE.currency, 112, SANS, 500) - 0.02 * 112 * 3;
  const money = 960 - (numberW + 40 + moneyW) / 2;
  const nx = mix(g, TILE.x - 100.3 * TILE.k, money + numberW / 2);
  const ny = mix(g, TILE.y - 25.5 * TILE.k, 236);
  const leave = away(f, T.lockup - 26, 30);
  const live = idle(f, 5);

  const u = 9.4; // the logo's units, in px
  // Petals gather into a great crescent, which then takes its place beside the name.
  const solid = io(f, T.lockup + 54, 36);
  const slide = io(f, T.lockup + 100, 72);
  const word = 150;
  const wordW = widthOf('Everlune', word);
  const iconW = 13.5 * u;
  const gap = 34;
  const total = iconW + gap + wordW;
  const big = u * zoomMix(slide, 2.7, 1);
  const breathe = 1 + 0.012 * Math.sin(f / 40);
  const m = big * breathe;
  // The crescent's own middle is a little left of the full moon's.
  const mx = mix(slide, 960 + (MOON.x - 13.8) * u * 2.7, 960 - total / 2 + (MOON.x - 7.04) * u);
  const my = mix(slide, 500, 450);
  // The name comes out from behind the moon: its window opens at the moon's edge and moves with it.
  const seat = 960 - total / 2 + iconW + gap;
  const edge = mx - (MOON.x - 7.04) * big + 13.5 * big + gap - 10;
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: cx - w / 2,
          top: cy - h / 2,
          width: w,
          height: h,
          borderRadius: mix(g, 20 * TILE.k, 0),
          overflow: 'hidden',
          background: 'linear-gradient(118deg, #2c1022 0%, #581c38 48%, #7c2247 78%, #8a4a50 100%)',
        }}
      >
        <div style={{ position: 'absolute', inset: 0, background: C.night, opacity: deep }} />
        {/* The tile as the app draws it, until its label has melted away. */}
        {f < T.price + 24 && (
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              opacity: 1 - io(f, T.price, 14),
            }}
          >
            <Crop src="guests/10.jpg" view={TILE.view} k={w / TILE.view[2]} />
          </div>
        )}
      </div>
      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${-leave * 1100}px)` }}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transform: `translate(${nx + live.x * g}px, ${ny + live.y * g}px) translate(-50%, -50%)`,
            fontFamily: SANS,
            fontWeight: 700,
            fontSize: size,
            letterSpacing: '-0.035em',
            color: '#fff',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {n}
        </div>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            transform: `translate(${money + numberW + 40 + live.x}px, ${212 + live.y}px)`,
            height: 134,
            lineHeight: '134px',
            overflow: 'hidden',
            fontFamily: SANS,
            fontWeight: 500,
            fontSize: 112,
            color: C.champagneLight,
            letterSpacing: '-0.02em',
          }}
        >
          <div style={{ transform: `translateY(${(1 - out(f, T.price + 56, 44)) * 110}%)` }}>
            {PRICE.currency}
          </div>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 372, textAlign: 'center' }}>
          <Line text="One price for the whole story" at={T.price + 48} size={76} color="#fff" />
        </div>
        {/* …and this is everything: the same invitation, further down. */}
        {EXTRAS.map(([file, name, focus], i) => {
          const p = out(f, T.price + 60 + i * 5, 54);
          return (
            <div
              key={file}
              style={{
                position: 'absolute',
                left: 960 + (i - 2.5) * 284 - 131,
                top: 552,
                transform: `translateY(${(1 - p) * 620 + Math.sin(f / 46 + i) * 5}px)`,
                width: 262,
              }}
            >
              <div
                style={{
                  position: 'relative',
                  height: 356,
                  borderRadius: 26,
                  overflow: 'hidden',
                  boxShadow: '0 0 0 1px rgb(230 207 166 / 0.3), 0 26px 50px rgb(0 0 0 / 0.3)',
                }}
              >
                <Pic
                  src={`extras/${file}.jpg`}
                  style={{
                    left: 0,
                    top: -(262 / 390) * 844 * focus + 178,
                    width: 262,
                    height: (262 / 390) * 844,
                  }}
                />
              </div>
              <div
                style={{
                  marginTop: 18,
                  textAlign: 'center',
                  fontFamily: DISPLAY,
                  fontSize: 34,
                  color: C.champagneLight,
                }}
              >
                {name}
              </div>
            </div>
          );
        })}
      </div>
      <Drift from={T.lockup + 96} />
      <Gather
        from={T.lockup - 46}
        to={T.lockup + 76}
        gone={T.lockup + 86}
        x={960 + (MOON.x - 13.8) * u * 2.7}
        y={500}
        u={u * 2.7}
        shade={SHADOW}
        n={620}
      />
      {f > T.lockup + 40 && (
        <AbsoluteFill
          style={{
            transformOrigin: '50% 48%',
            transform: `scale(${1 + 0.00016 * Math.max(0, f - T.lockup - 172) * io(f, T.lockup + 172, 90)})`,
          }}
        >
          <svg style={{ position: 'absolute', left: 0, top: 0 }} width={1920} height={1080}>
            <defs>
              <radialGradient id="moon" cx="0.36" cy="0.32" r="0.8">
                <stop offset="0" stopColor="#fff" />
                <stop offset="0.45" stopColor="#f7ead2" />
                <stop offset="1" stopColor={C.champagneLight} />
              </radialGradient>
              <mask id="crescent">
                <circle cx={mx} cy={my} r={8.5 * m} fill="#fff" />
                <circle cx={mx + SHADOW[0] * m} cy={my + SHADOW[1] * m} r={9.5 * m} fill="#000" />
              </mask>
            </defs>
            <circle
              cx={mx}
              cy={my}
              r={8.5 * m}
              fill="url(#moon)"
              mask="url(#crescent)"
              opacity={solid}
            />
          </svg>
          <div
            style={{
              position: 'absolute',
              left: edge,
              top: 450 - word * 0.65,
              width: wordW + 30,
              height: word * 1.3,
              overflow: 'hidden',
              fontFamily: DISPLAY,
              fontSize: word,
              lineHeight: 1.3,
              color: '#fff',
              whiteSpace: 'pre',
            }}
          >
            <div style={{ transform: `translateX(${seat - edge - (1 - slide) * wordW * 1.04}px)` }}>
              Everlune
            </div>
          </div>
          <div style={{ position: 'absolute', left: 0, right: 0, top: 618, textAlign: 'center' }}>
            <Line
              text="Your story is the invitation"
              at={T.lockup + 160}
              size={72}
              color="#fff"
              gap={4}
            />
          </div>
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: 742,
              textAlign: 'center',
              fontFamily: SANS,
              fontSize: 40,
              fontWeight: 500,
              color: C.champagneLight,
            }}
          >
            <div
              style={{
                opacity: out(f, T.lockup + 192, 50),
                transform: `translateY(${(1 - out(f, T.lockup + 192, 50)) * 24}px)`,
              }}
            >
              Make yours today at everlune.me
            </div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
