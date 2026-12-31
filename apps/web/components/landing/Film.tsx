'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import styles from './Landing.module.css';

/** A new cut gets a new version: the files are cached for a year (scripts/site-photos.mjs uploads them). */
const FILM = '/showcase-photos/film/everlune-v1';
const STILL = '/showcase-photos/film/everlune-still-v2.jpg';
const CAPTIONS = '/film/everlune-v1.en.vtt';

/** Silent films start by themselves, except for visitors who asked for less motion or less data. */
const startsAlone = () => {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return (
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches && connection?.saveData !== true
  );
};

/**
 * The Everlune film (brand/ad). It is downloaded only once a visitor reaches it, plays silently
 * on a loop while it is on screen, and starts again from the beginning, with the browser's own
 * controls, when they ask for the sound. Until it plays, and whenever it cannot, the still stays.
 */
export function Film() {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [sound, setSound] = useState(false);
  const [paused, setPaused] = useState(false);

  // Reaching the film mounts it (unless it waits to be asked), and leaving it always pauses it.
  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const alone = startsAlone();
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) video.current?.pause();
        else if (alone && !sound && !paused) {
          setMounted(true);
          // Autoplay can still be refused (Low Power Mode on iPhone): then the still stays.
          video.current?.play().catch(() => undefined);
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [sound, paused]);

  // Phones get the lighter file. Emptying the video when it leaves the page stops its download.
  useEffect(() => {
    const element = video.current;
    if (!mounted || !element) return;
    const wide = window.matchMedia('(min-width: 52rem)').matches;
    element.src = `${FILM}-${wide ? '1080' : '720'}.mp4`;
    element.play().catch(() => undefined);
    return () => {
      element.removeAttribute('src');
      element.load();
    };
  }, [mounted]);

  // The sound was asked for by a tap, so browsers let it play.
  useEffect(() => {
    const element = video.current;
    if (!mounted || !sound || !element) return;
    element.muted = false;
    element.currentTime = 0;
    element.play().catch(() => undefined);
    element.focus({ preventScroll: true });
  }, [mounted, sound]);

  return (
    <div className={styles['film']} data-film>
      <div ref={frame} className={styles['filmFrame']}>
        <Image
          src={STILL}
          alt="Everlune: your story is the invitation. Three phones show invitations in different designs."
          fill
          sizes="(min-width: 70rem) 1040px, 95vw"
          className={styles['filmStill']}
        />
        {mounted && (
          <video
            ref={video}
            className={styles['filmVideo']}
            aria-label="The Everlune film"
            muted={!sound}
            loop={!sound}
            controls={sound}
            playsInline
            preload="auto"
            data-ready={ready || undefined}
            onPlaying={() => {
              setReady(true);
            }}
          >
            <track kind="captions" src={CAPTIONS} srcLang="en" label="English" />
          </video>
        )}
      </div>
      {!sound && (
        <div className={styles['filmActions']}>
          <button
            type="button"
            className={styles['filmSound']}
            onClick={() => {
              setMounted(true);
              setSound(true);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M8 5.5v13l10.5-6.5Z" />
            </svg>
            Play with sound
          </button>
          {ready && (
            <button
              type="button"
              className={styles['filmPause']}
              aria-label={paused ? 'Play the film' : 'Pause the film'}
              onClick={() => {
                if (paused) video.current?.play().catch(() => undefined);
                else video.current?.pause();
                setPaused(!paused);
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d={paused ? 'M8 5.5v13l10.5-6.5Z' : 'M7 5.5h3.5v13H7Zm6.5 0H17v13h-3.5Z'} />
              </svg>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
