// The film's music: "Golden Storm", cut to the picture in two places and making room for the voice.
// node scripts/score.mjs -> public/sfx/score.wav. Needs ffmpeg, public/music/bed.mp3 and voice.json (voice.mjs).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const SR = 48000;
const BEAT = 60 / 128; // the film's
const LENGTH = 67.5;
const N = Math.round(LENGTH * SR);
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (v) => v * v * (3 - 2 * v);

// The track, played 0.8 % faster so its beat (127 a minute, the first at 0.004 s) is the film's.
const TRACK = { beat: 60 / 127, first: 0.004 };
const raw = execFileSync(
  'ffmpeg',
  ['-v', 'error', '-i', 'public/music/bed.mp3', '-ac', '2', '-ar', String(SR)].concat([
    ...['-f', 'wav', '-c:a', 'pcm_s16le', '-'],
  ]),
  { maxBuffer: 1 << 28 },
);
const data = raw.indexOf('data', 0, 'latin1') + 8;
const last = ((raw.length - data) >> 2) - 1;
const sample = (i, c) => (i < 0 || i > last ? 0 : raw.readInt16LE(data + i * 4 + c * 2) / 32768);
/** The track at one of its own beats, between its samples. */
const track = (beat, c) => {
  const x = (TRACK.first + beat * TRACK.beat) * SR;
  const i = Math.floor(x);
  const t = x - i;
  const [p, q, r, s] = [sample(i - 1, c), sample(i, c), sample(i + 1, c), sample(i + 2, c)];
  return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p)));
};
/** From a beat of the film, which beat of the track plays, and how loud. Every cut is on a bar line of both. */
const PARTS = [
  { from: 0, at: 12, gain: 1 }, // the groove, two beats of silence, and its first lift breaks the seal (beat 20)
  { from: 44, at: 80, gain: 1 }, // quiet for the childhood photo; it lifts with the designs (60), rests at the price (124)
  { from: 132, at: 176, gain: 1.9 }, // its own last bars, under the name
];
const FADE = 0.03; // seconds; each cut is finished just before the beat
const music = (t, c) => {
  let v = 0;
  for (const [i, { from, at, gain }] of PARTS.entries()) {
    const come = i ? clamp((t - from * BEAT + FADE + 0.004) / FADE) : 1;
    const next = PARTS[i + 1];
    const go = next ? clamp((t - next.from * BEAT + FADE + 0.004) / FADE) : 0;
    const w = Math.min(come, 1 - go);
    if (w > 0) v += track(at + t / BEAT - from, c) * gain * Math.sin((w * Math.PI) / 2);
  }
  return v;
};

const voice = JSON.parse(fs.readFileSync('src/films/main/voice.json', 'utf8'));
/** How much the voice is speaking, 0 to 1: the music makes room before each line and comes back slowly after it. */
const speaking = (t) =>
  Math.max(
    0,
    ...voice.map(([a, z]) =>
      Math.min(ease(clamp((t - a + 0.22) / 0.22)), ease(clamp((z + 0.55 - t) / 0.55))),
    ),
  );

const BED = 0.5;
const DUCK = 0.52; // how much of the music leaves under a line
const b = Buffer.alloc(44 + N * 4);
b.write('RIFF', 0);
b.writeUInt32LE(36 + N * 4, 4);
b.write('WAVEfmt ', 8);
b.writeUInt32LE(16, 16);
b.writeUInt16LE(1, 20);
b.writeUInt16LE(2, 22);
b.writeUInt32LE(SR, 24);
b.writeUInt32LE(SR * 4, 28);
b.writeUInt16LE(4, 32);
b.writeUInt16LE(16, 34);
b.write('data', 36);
b.writeUInt32LE(N * 4, 40);
let duck = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  if (i % 96 === 0) duck = speaking(t);
  const g = BED * (1 - DUCK * duck) * clamp(t / 0.15) * ease(clamp((LENGTH - t) / 1.6));
  for (const c of [0, 1])
    b.writeInt16LE(Math.round(Math.tanh(music(t, c) * g) * 32000), 44 + i * 4 + c * 2);
}
fs.writeFileSync('public/sfx/score.wav', b);

// How far the voice stands above the music, line by line, where speech lives (300 Hz to 4 kHz).
const speech = fs.readFileSync('public/voice/voice.wav');
const band = (buf, from, to) => {
  let lo = 0;
  let hi = 0;
  let e = 0;
  for (let i = Math.round(from * SR); i < to * SR; i++) {
    const v = (buf.readInt16LE(44 + i * 4) + buf.readInt16LE(46 + i * 4)) / 65536;
    hi += 0.41 * (v - hi);
    lo += 0.0385 * (hi - lo);
    e += (hi - lo) ** 2;
  }
  return 10 * Math.log10(e / ((to - from) * SR) + 1e-9);
};
const VOICE = 0.8; // its volume in Sound.tsx
const over = voice.map(([a, z]) => band(speech, a, z) + 20 * Math.log10(VOICE) - band(b, a, z));
console.log('voice above music, dB:', over.map((v) => v.toFixed(0)).join(' '));
const loud = (from, to) => band(b, from * BEAT, to * BEAT).toFixed(0);
console.log(
  'music by section, dB:',
  [
    [0, 16],
    [20, 40],
    [42, 56],
    [58, 72],
    [74, 104],
    [106, 120],
    [122, 129],
    [132, 140],
  ]
    .map(([x, y]) => loud(x, y))
    .join(' '),
);
