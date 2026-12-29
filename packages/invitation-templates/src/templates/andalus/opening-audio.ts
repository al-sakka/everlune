/**
 * Sound for the Andalus opening, synthesised with the Web Audio API: no audio files to download
 * and no music licence to track. Browser-only; every entry point is a no-op where Web Audio is
 * unavailable. Browsers only allow audio to start inside a user gesture, so `openingSound()` and
 * `music.start()` must be called from (or shortly after) a tap or key press.
 *
 *  - `openingSound()`: a knock, the long creak of the gate and a run up the strings.
 *  - `music`: a slow air for a plucked oud over a drone, in a Hijaz mode. Loops for as long as the invitation is
 *    open, fades in and out, and pauses while the page is hidden.
 */

type Ctx = AudioContext;

let context: Ctx | undefined;
let room: ConvolverNode | undefined;

const audioContext = (): Ctx | undefined => {
  if (context) return context;
  if (typeof window === 'undefined') return undefined;
  const Constructor =
    'AudioContext' in window
      ? window.AudioContext
      : (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Constructor) return undefined;
  context = new Constructor();
  return context;
};

export const audioSupported = (): boolean =>
  typeof window !== 'undefined' &&
  ('AudioContext' in window || 'webkitAudioContext' in (window as object));

/** A small, soft room: decaying stereo noise as the impulse response. */
const reverb = (ctx: Ctx): ConvolverNode => {
  if (room) return room;
  // Weak devices get a shorter, mono room: far cheaper to build (on the tap) and to play through.
  const lite = document.documentElement.dataset['swLite'] !== undefined;
  const seconds = lite ? 1.2 : 3.2;
  const length = Math.floor(ctx.sampleRate * seconds);
  const impulse = ctx.createBuffer(lite ? 1 : 2, length, ctx.sampleRate);
  for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
    const data = impulse.getChannelData(channel);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 3;
    }
  }
  room = ctx.createConvolver();
  room.buffer = impulse;
  const wet = ctx.createGain();
  wet.gain.value = 0.5;
  room.connect(wet).connect(ctx.destination);
  return room;
};

let noiseBuffer: AudioBuffer | undefined;
const noise = (ctx: Ctx): AudioBufferSourceNode => {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer;
  return source;
};

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

/** Gain node with an attack/exponential-decay envelope. */
const envelope = (ctx: Ctx, at: number, peak: number, attack: number, decay: number) => {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
  return gain;
};

/** A plucked string: bright at the pluck, quickly warm. */
const bell = (ctx: Ctx, out: AudioNode, midi: number, at: number, velocity: number) => {
  const partials: [ratio: number, level: number, decay: number][] = [
    [1, 1, 1.7],
    [2, 0.34, 0.8],
    [3, 0.16, 0.45],
    [4, 0.07, 0.25],
  ];
  for (const [ratio, level, decay] of partials) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = hz(midi) * ratio;
    const gain = envelope(ctx, at, velocity * level, 0.004, decay);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + decay + 0.05);
  }
};

/** A knock, the long creak of the gate and a run up the strings. */
export const openingSound = () => {
  const ctx = audioContext();
  if (!ctx) return;
  void ctx.resume();
  const now = ctx.currentTime + 0.02;
  const out = ctx.createGain();
  out.gain.value = 0.55;
  out.connect(ctx.destination);
  out.connect(reverb(ctx));

  // Filtered noise: [start, length, from Hz, to Hz, peak].
  for (const [start, length, low, high, peak] of [
    [0, 0.12, 120, 160, 0.5],
    [0.5, 1.2, 180, 420, 0.1],
  ] as const) {
    const swish = noise(ctx);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = 0.8;
    band.frequency.setValueAtTime(low, now + start);
    band.frequency.linearRampToValueAtTime(high, now + start + length);
    const gain = envelope(ctx, now + start, peak, length * 0.4, length * 0.6);
    swish.connect(band).connect(gain).connect(out);
    swish.start(now + start);
    swish.stop(now + start + length + 0.05);
  }

  // Notes: [midi, start, velocity].
  for (const [midi, start, velocity] of [
    [62, 0.55, 0.14],
    [63, 0.7, 0.13],
    [66, 0.85, 0.13],
    [67, 1.0, 0.13],
    [69, 1.15, 0.13],
    [74, 1.35, 0.15],
  ] as const) {
    bell(ctx, out, midi, now + start, velocity);
  }
};

/*
 * The air: 6/4 at 88 bpm in D Hijaz (D, E flat, F sharp, G, A, B flat, C), eight bars looping. Each bar has a bass note and pad chord, a rolling pattern in
 * eighths and, from the second pass on, a simple melody.
 */
const BEAT = 60 / 88;
const BAR = BEAT * 6;
const PROGRESSION: { bass: number; tones: number[] }[] = [
  { bass: 38, tones: [62, 66, 69, 74] }, // D
  { bass: 38, tones: [62, 66, 69, 72] }, // D7
  { bass: 39, tones: [63, 67, 70, 75] }, // Eb
  { bass: 38, tones: [62, 66, 69, 74] }, // D
  { bass: 43, tones: [62, 67, 70, 74] }, // Gm
  { bass: 48, tones: [60, 67, 70, 75] }, // Cm7
  { bass: 39, tones: [63, 67, 70, 75] }, // Eb
  { bass: 38, tones: [62, 66, 69, 74] }, // D
];
/** [bar, beat, midi] */
const MELODY: [number, number, number][] = [
  [0, 0, 74],
  [0, 3, 75],
  [0, 4, 78],
  [1, 0, 79],
  [1, 2, 78],
  [1, 4, 75],
  [2, 0, 79],
  [2, 3, 82],
  [3, 0, 81],
  [4, 0, 82],
  [4, 2, 81],
  [4, 4, 79],
  [5, 0, 79],
  [5, 3, 75],
  [6, 0, 78],
  [6, 3, 75],
  [7, 0, 74],
];
const ARPEGGIO = [0, 1, 2, 3, 2, 1, 0, 2, 1, 3, 2, 1];
const VOLUME = 0.2;

class MusicBox {
  private master: GainNode | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private nextBar = 0;
  private bar = 0;
  private pass = 0;
  private wanted = false;

  constructor() {
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (!this.wanted || !context) return;
        if (document.visibilityState === 'hidden') {
          this.halt();
          void context.suspend();
        } else {
          void context.resume().then(() => {
            this.run();
          });
        }
      });
    }
  }

  get playing() {
    return this.wanted;
  }

  /** Starts (or resumes) playback. Returns false when audio is unavailable or still blocked. */
  async start(): Promise<boolean> {
    const ctx = audioContext();
    if (!ctx) return false;
    this.wanted = true;
    if (ctx.state !== 'running') {
      try {
        await ctx.resume();
      } catch {
        // Fall through to the state check.
      }
    }
    // stop() may have been called while resuming.
    if (ctx.state !== 'running' || !this.stillWanted()) {
      this.wanted = false;
      return false;
    }
    if (!this.master) {
      this.master = ctx.createGain();
      this.master.gain.value = 0.0001;
      const soften = ctx.createBiquadFilter();
      soften.type = 'lowpass';
      soften.frequency.value = 5200;
      this.master.connect(soften);
      soften.connect(ctx.destination);
      soften.connect(reverb(ctx));
    }
    const gain = this.master.gain;
    gain.cancelScheduledValues(ctx.currentTime);
    gain.setValueAtTime(Math.max(gain.value, 0.0001), ctx.currentTime);
    gain.exponentialRampToValueAtTime(VOLUME, ctx.currentTime + 3);
    this.run();
    return true;
  }

  /** Fades out, then stops scheduling. */
  stop() {
    this.wanted = false;
    const ctx = context;
    if (!ctx || !this.master) return;
    const gain = this.master.gain;
    gain.cancelScheduledValues(ctx.currentTime);
    gain.setValueAtTime(Math.max(gain.value, 0.0001), ctx.currentTime);
    gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.8);
    setTimeout(() => {
      if (!this.wanted) this.halt();
    }, 900);
  }

  /** A method, not a field read, so the check after an `await` is not narrowed away. */
  private stillWanted() {
    return this.wanted;
  }

  private run() {
    if (this.timer || !context) return;
    this.nextBar = Math.max(this.nextBar, context.currentTime + 0.1);
    this.timer = setInterval(() => {
      this.schedule();
    }, 120);
    this.schedule();
  }

  private halt() {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  private schedule() {
    const ctx = context;
    if (!ctx || !this.master) return;
    if (this.nextBar < ctx.currentTime) this.nextBar = ctx.currentTime + 0.05;
    while (this.nextBar < ctx.currentTime + 0.6) {
      this.playBar(ctx, this.master, this.nextBar);
      this.nextBar += BAR;
      this.bar = (this.bar + 1) % PROGRESSION.length;
      if (this.bar === 0) this.pass++;
    }
  }

  private playBar(ctx: Ctx, out: GainNode, at: number) {
    const chord = PROGRESSION[this.bar];
    if (!chord) return;
    const human = () => (Math.random() - 0.5) * 0.016;

    // Pad: soft detuned triangles under the bar, low-passed.
    const pad = ctx.createBiquadFilter();
    pad.type = 'lowpass';
    pad.frequency.value = 800;
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, at);
    padGain.gain.exponentialRampToValueAtTime(0.05, at + 0.9);
    padGain.gain.setValueAtTime(0.05, at + BAR - 0.2);
    padGain.gain.exponentialRampToValueAtTime(0.0001, at + BAR + 1.2);
    pad.connect(padGain).connect(out);
    for (const midi of [chord.bass + 12, ...chord.tones.slice(0, 3).map((m) => m - 12)]) {
      for (const detune of [-5, 5]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = hz(midi);
        osc.detune.value = detune;
        osc.connect(pad);
        osc.start(at);
        osc.stop(at + BAR + 1.3);
      }
    }

    // Bass tine on the downbeat.
    bell(ctx, out, chord.bass + 12, at + human(), 0.18);

    // Arpeggio in eighths, quieter on the off-beats.
    ARPEGGIO.forEach((index, step) => {
      const midi = chord.tones[index];
      if (midi === undefined) return;
      const velocity = (step % 2 === 0 ? 0.075 : 0.05) * (0.85 + Math.random() * 0.3);
      bell(ctx, out, midi, at + (step * BEAT) / 2 + human(), velocity);
    });

    // Melody from the second pass, so the piece opens gently.
    if (this.pass > 0) {
      for (const [bar, beat, midi] of MELODY) {
        if (bar === this.bar) bell(ctx, out, midi, at + beat * BEAT + human(), 0.12);
      }
    }
  }
}

export const music = new MusicBox();
