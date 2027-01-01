'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useSay } from '@/components/language/LanguageProvider';
import type { Words } from '@/lib/language';
import styles from './Landing.module.css';
import { StatusBar } from './StatusBar';

const noSubscription = () => () => undefined;
const motionAllowed = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const linkedMood = () => new URLSearchParams(window.location.search).get('mood');

interface View {
  readonly current: number;
  readonly previous?: number;
  readonly loaded: boolean;
}

export interface PhoneMood {
  readonly id: string;
  readonly name: Words;
  readonly video: string;
  readonly poster: string;
}

/** One mood on the phone's screen: its sealed opening, then the recorded invitation over it. */
function Screen({
  mood,
  label,
  active,
  entering,
  loaded,
  onLoaded,
  onEntered,
}: {
  readonly mood: PhoneMood;
  readonly label: string;
  /** False for the mood being replaced, which holds still beneath the new one. */
  readonly active: boolean;
  readonly entering: boolean;
  readonly loaded: boolean;
  readonly onLoaded: () => void;
  readonly onEntered: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const play = useSyncExternalStore(noSubscription, motionAllowed, () => false);
  const [ready, setReady] = useState(false);

  // A video taken off the page keeps downloading and holds one of the browser's few connections
  // to the site, so the next pages' photos wait in line: emptying it stops the download at once.
  useEffect(() => {
    const element = ref.current;
    if (!play || !element) return;
    element.src = mood.video;
    return () => {
      element.removeAttribute('src');
      element.load();
    };
  }, [play, mood.video]);

  useEffect(() => {
    const element = ref.current;
    if (!play || !active || !element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        // Autoplay can still be refused (Low Power Mode on iPhone): then the poster stays.
        element.play().catch(() => undefined);
      } else {
        element.pause();
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      element.pause();
    };
  }, [play, active]);

  return (
    <div
      className={styles['phoneMood']}
      data-entering={entering || undefined}
      data-loaded={loaded || undefined}
      onAnimationEnd={onEntered}
      aria-hidden={!active || undefined}
    >
      <Image
        src={mood.poster}
        alt={label}
        fill
        loading="eager"
        fetchPriority="high"
        sizes="(min-width: 64rem) 300px, 260px"
        className={styles['phonePoster']}
        onLoad={onLoaded}
        onError={onLoaded}
      />
      {play && (
        <video
          ref={ref}
          className={styles['phoneVideo']}
          muted
          loop
          playsInline
          preload="metadata"
          data-ready={ready || undefined}
          onPlaying={() => {
            setReady(true);
          }}
          aria-hidden="true"
          tabIndex={-1}
          disablePictureInPicture
          disableRemotePlayback
        />
      )}
    </div>
  );
}

function Arrow({
  label,
  path,
  onClick,
}: {
  readonly label: string;
  readonly path: string;
  readonly onClick: () => void;
}) {
  return (
    <button type="button" className={styles['moodArrow']} aria-label={label} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path d={path} />
      </svg>
    </button>
  );
}

/**
 * A phone playing the real invitation, exactly as a guest receives it: the opening appears,
 * is opened, and the story glides through to the countdown and RSVP, then loops. Arrows under
 * the phone go through the moods. Each is a video recorded from the real rendering
 * (scripts/record-showcase-tour.mjs): a live page framed inside this one is heavy on a phone,
 * and iOS does not scroll a framed page reliably. The poster (the sealed opening) is the first
 * paint. A mood is downloaded only when the visitor turns to it. The video plays only while
 * the phone is on screen, and never for visitors who prefer reduced motion.
 */
export function PhonePreview({ moods }: { readonly moods: readonly PhoneMood[] }) {
  const say = useSay();
  // The previous mood stays beneath until the new one has loaded and faded in over it.
  const [turned, setView] = useState<View>();
  // A guest arriving from an invitation (?mood=) finds the design they just saw.
  const linked = useSyncExternalStore(noSubscription, linkedMood, () => null);
  const first = Math.max(
    0,
    moods.findIndex((mood) => mood.id === linked),
  );
  const start: View = { current: first, loaded: true };
  const view = turned ?? start;
  const turn = (step: number) => {
    setView((from) => {
      const { current, previous, loaded } = from ?? start;
      const next = (current + step + moods.length) % moods.length;
      // Turned again before the last one loaded: what is on screen is still the one before it.
      const visible = loaded ? current : previous;
      return visible === undefined || visible === next
        ? { current: next, loaded: true }
        : { current: next, previous: visible, loaded: false };
    });
  };

  const shown = moods[view.current];
  return (
    <div
      className={styles['phoneShow']}
      role="group"
      aria-label={say({ en: 'Invitation preview', ar: 'معاينة الدعوة' })}
    >
      <div className={styles['phone']}>
        <span className={styles['phoneButtons']} aria-hidden="true" />
        <div className={styles['phoneScreen']}>
          {moods.map((mood, index) => {
            const active = index === view.current;
            if (!active && index !== view.previous) return null;
            return (
              <Screen
                key={mood.poster}
                mood={mood}
                label={say({
                  en: `${mood.name.en} example invitation for Layla and Omar, playing on a phone`,
                  ar: `دعوة ليلى وعمر بتصميم ${mood.name.ar} على شاشة هاتف`,
                })}
                active={active}
                entering={active && view.previous !== undefined}
                loaded={view.loaded}
                onLoaded={() => {
                  setView((v) => (v?.current === index && !v.loaded ? { ...v, loaded: true } : v));
                }}
                onEntered={() => {
                  setView((v) => (v?.current === index ? { current: index, loaded: true } : v));
                }}
              />
            );
          })}
          {/* The phone itself: status bar and Dynamic Island, drawn over the screen. */}
          <StatusBar />
        </div>
      </div>
      <div className={styles['moodPicker']}>
        <Arrow
          label={say({ en: 'Previous design', ar: 'التصميم السابق' })}
          path="M15 5l-7 7 7 7"
          onClick={() => {
            turn(-1);
          }}
        />
        <span className={styles['moodName']} aria-live="polite">
          {shown && say(shown.name)}
        </span>
        <Arrow
          label={say({ en: 'Next design', ar: 'التصميم التالي' })}
          path="M9 5l7 7-7 7"
          onClick={() => {
            turn(1);
          }}
        />
      </div>
    </div>
  );
}
