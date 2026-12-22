'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import styles from './Landing.module.css';
import { StatusBar } from './StatusBar';

/** The invitation renders at a real phone viewport and is scaled into the frame. */
const VIEWPORT = { width: 390, height: 844 } as const;
/** How long the sealed envelope rests before the phone "taps" it. */
const ENVELOPE_HOLD_MS = 1500;
/** The envelope's opening sequence, until the invitation is fully revealed (opening.tsx). */
const OPENING_MS = 3400;
/** Pause on each composed moment, long enough to read it. */
const HOLD_MS = 2600;
/** Glide speed between moments, and the shortest glide. */
const MS_PER_SCREEN = 2300;
const MIN_GLIDE_MS = 1500;
/** Fade between loops. */
const FADE_MS = 700;

/** Gentle at both ends, with no sudden middle: the camera drifts rather than jumps. */
const easeInOutSine = (t: number) => -(Math.cos(Math.PI * t) - 1) / 2;

/**
 * Scroll positions (px) worth stopping at: every scene's rest point and every content layer's
 * rest point in the portrait composition, as published by the scroll-world engine.
 */
const stopsIn = (doc: Document): number[] => {
  const world = doc.querySelector<HTMLElement>('.sw-world');
  const stage = world?.querySelector<HTMLElement>('.sw-stage');
  if (!world || !stage) return [];
  const screens = new Set<number>();
  for (const scene of doc.querySelectorAll<HTMLElement>('[data-sw-rest]')) {
    screens.add(Number(scene.dataset['swRest']));
  }
  for (const layer of doc.querySelectorAll<HTMLElement>('[data-sw-at]:not([data-sw-decor])')) {
    screens.add(Number(layer.dataset['swAt']?.split(' ')[1]));
  }
  const top = world.offsetTop;
  const sorted = [...screens].filter(Number.isFinite).sort((a, b) => a - b);
  // Merge stops closer than half a screen: one pause per composed moment.
  const merged = sorted.filter(
    (value, index) => index === 0 || value - (sorted[index - 1] ?? 0) > 0.5,
  );
  return [0, ...merged.map((s) => top + s * stage.clientHeight)];
};

const noSubscription = () => () => undefined;
const motionAllowed = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A phone playing the real invitation, exactly as a guest receives it: the envelope appears,
 * is opened, and the story glides from moment to moment; then the whole thing loops. The
 * showcase is framed (same origin) and driven from here. The poster is the first paint; the
 * frame starts loading as soon as the page is interactive, and never for visitors who prefer
 * reduced motion.
 */
export function PhonePreview({
  src,
  poster,
  label,
}: {
  readonly src: string;
  readonly poster: string;
  readonly label: string;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const load = useSyncExternalStore(noSubscription, motionAllowed, () => false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const iframe = frame.current;
    if (!load || !iframe) return;
    let raf = 0;
    let visible = true;
    let cancelled = false;
    const timers = new Set<number>();
    const later = (ms: number, run: () => void) => {
      const id = window.setTimeout(() => {
        timers.delete(id);
        if (!cancelled) run();
      }, ms);
      timers.add(id);
    };
    /** Waits while the phone is off screen or the tab is hidden, then runs. */
    const whenSeen = (run: () => void) => {
      if (visible && !document.hidden) run();
      else {
        later(400, () => {
          whenSeen(run);
        });
      }
    };

    const glideThrough = (win: Window, stops: readonly number[], index: number) => {
      const next = index + 1;
      const to = stops[next];
      if (to === undefined) {
        // The end of the story: fade out and start again from the envelope.
        later(HOLD_MS, () => {
          setReady(false);
          later(FADE_MS, () => {
            win.location.reload();
          });
        });
        return;
      }
      const from = win.scrollY;
      const duration = Math.max(
        MIN_GLIDE_MS,
        (Math.abs(to - from) / win.innerHeight) * MS_PER_SCREEN,
      );
      let t0 = 0;
      const step = (now: number) => {
        if (cancelled) return;
        t0 ||= now;
        const t = Math.min(1, (now - t0) / duration);
        win.scrollTo({ top: from + (to - from) * easeInOutSine(t), behavior: 'instant' });
        if (t < 1) {
          raf = requestAnimationFrame(step);
          return;
        }
        later(HOLD_MS, () => {
          whenSeen(() => {
            glideThrough(win, stops, next);
          });
        });
      };
      raf = requestAnimationFrame(step);
    };

    const play = () => {
      const win = iframe.contentWindow;
      const doc = iframe.contentDocument;
      if (!win || !doc || win.location.href === 'about:blank') return;
      let waited = 0;
      // The envelope appears once the invitation hydrates; without one, begin on the opening.
      const start = () => {
        const open = doc.querySelector<HTMLButtonElement>('[data-opening] [role="dialog"] button');
        const sealed = doc.documentElement.hasAttribute('data-envelope');
        if (!open && sealed && waited < 6000) {
          waited += 100;
          later(100, start);
          return;
        }
        setReady(true);
        const story = () => {
          const stops = stopsIn(doc);
          if (stops.length < 2) return;
          whenSeen(() => {
            glideThrough(win, stops, 0);
          });
        };
        if (!open) {
          later(HOLD_MS, story);
          return;
        }
        later(ENVELOPE_HOLD_MS, () => {
          whenSeen(() => {
            open.click();
            later(OPENING_MS + HOLD_MS * 0.6, story);
          });
        });
      };
      start();
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
    });
    if (box.current) observer.observe(box.current);
    // Every load, including each loop's reload, plays the invitation from the envelope.
    iframe.addEventListener('load', play);
    if (iframe.contentDocument?.readyState === 'complete') play();
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      timers.forEach((id) => {
        window.clearTimeout(id);
      });
      observer.disconnect();
      iframe.removeEventListener('load', play);
    };
  }, [load]);

  return (
    <div className={styles['phone']} ref={box}>
      <span className={styles['phoneButtons']} aria-hidden="true" />
      <div className={styles['phoneScreen']}>
        <Image
          src={poster}
          alt={label}
          fill
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 64rem) 300px, 72vw"
          className={styles['phonePoster']}
        />
        {load && (
          <iframe
            ref={frame}
            src={src}
            title={label}
            className={styles['phoneFrame']}
            data-ready={ready || undefined}
            width={VIEWPORT.width}
            height={VIEWPORT.height}
            // A moving picture, not a second page to navigate: the full example is one tap away.
            inert
            tabIndex={-1}
            aria-hidden="true"
          />
        )}
        {/* The phone itself: status bar and Dynamic Island, drawn over the screen. */}
        <StatusBar />
      </div>
    </div>
  );
}
