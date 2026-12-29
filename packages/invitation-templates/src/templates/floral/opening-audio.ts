/**
 * Sound for the Floral opening, synthesised with the Web Audio API: no audio files to download
 * and no music licence to track. Browser-only; every entry point is a no-op where Web Audio is
 * unavailable. Browsers only allow audio to start inside a user gesture, so `sealSound()` and
 * `music.start()` must be called from (or shortly after) a tap or key press.
 *
 *  - `sealSound()`: wax cracking, a soft chime and the rustle of the flap.
 *  - `music`: a gentle generative music-box waltz with a warm pad, looping for as long as the
 *    invitation is open. Fades in and out; pauses while the page is hidden.
 */

import type * as Score from './opening-score';

type Ctx = AudioContext;

let context: Ctx | undefined;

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

let score: typeof Score | undefined;

/** Fetches the sounds (opening-score.ts), ideally ahead of the tap that needs them. */
export const loadSounds = async (): Promise<void> => {
  try {
    score ??= await import('./opening-score');
  } catch {
    // Offline for a moment: the next tap tries again.
  }
};

/**
 * Wax cracking, a chime as the seal breaks, then paper rustling as the flap lifts. Silent if the
 * sounds have not arrived yet: late, they would miss the picture.
 */
export const sealSound = () => {
  const ctx = audioContext();
  if (!ctx) return;
  // Always, and first: this tap is what allows the music to start later.
  void ctx.resume();
  score?.playSeal(ctx);
};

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
    // Resumed before anything is awaited: browsers only allow it inside the tap.
    const resumed = ctx.state === 'running' ? undefined : ctx.resume().catch(() => undefined);
    await Promise.all([resumed, loadSounds()]);
    // stop() may have been called meanwhile.
    if (!score || ctx.state !== 'running' || !this.stillWanted()) {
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
      soften.connect(score.reverb(ctx));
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
    if (!ctx || !score || !this.master) return;
    if (this.nextBar < ctx.currentTime) this.nextBar = ctx.currentTime + 0.05;
    while (this.nextBar < ctx.currentTime + 0.6) {
      score.playBar(ctx, this.master, this.nextBar, this.bar, this.pass);
      this.nextBar += score.BAR;
      this.bar = (this.bar + 1) % score.BARS;
      if (this.bar === 0) this.pass++;
    }
  }
}

export const music = new MusicBox();
