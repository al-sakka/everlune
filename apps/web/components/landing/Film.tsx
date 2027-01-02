'use client';

import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLanguage, useSay } from '@/components/language/LanguageProvider';
import { isWeak } from '@/lib/weak-device';
import styles from './Landing.module.css';

/** A new cut gets a new version: the files are cached for a year (scripts/site-photos.mjs uploads them). */
const FILM = '/showcase-photos/film/everlune-v2';
const STILL = '/showcase-photos/film/everlune-still-v2.jpg';
/** The film starts by itself, except on weak devices and for visitors who want less motion or data. */
const startsAlone = () => {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  return (
    !isWeak() &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    connection?.saveData !== true
  );
};

/**
 * The Everlune film (brand/ad). It loads as soon as the page itself has, and plays silently on a
 * loop whenever it is on screen. Pressing it anywhere starts it again from the beginning, with
 * sound and the browser's own controls. Until it plays, and whenever it cannot, the still stays.
 */
export function Film() {
  const say = useSay();
  const page = useLanguage();
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [mounted, setMounted] = useState(false);
  const [ready, setReady] = useState(false);
  const [sound, setSound] = useState(false);
  const visible = useRef(false);
  /** How often the pressed film has failed, and the fetch of the whole file that ends the attempts. */
  const failures = useRef(0);
  const rescue = useRef<AbortController>(null);

  // The page comes first: the film never competes with it for the connection.
  useEffect(() => {
    if (!startsAlone()) return;
    const mount = () => {
      setMounted(true);
    };
    if (document.readyState === 'complete') {
      const timer = window.setTimeout(mount);
      return () => {
        window.clearTimeout(timer);
      };
    }
    window.addEventListener('load', mount, { once: true });
    return () => {
      window.removeEventListener('load', mount);
    };
  }, []);

  // A track's `default` only counts when it loads: the switch turns the subtitles on and off itself.
  useEffect(() => {
    for (const track of video.current?.textTracks ?? []) {
      if (track.language === 'ar') track.mode = page === 'ar' ? 'showing' : 'disabled';
      else if (page === 'ar') track.mode = 'disabled';
    }
  }, [mounted, page]);

  // Phones get the lighter file. Emptying the video when it leaves the page stops its download.
  useEffect(() => {
    const element = video.current;
    if (!mounted || !element) return;
    // React sets only the property; Safari also looks for the attribute before it autoplays.
    element.defaultMuted = true;
    const large = window.matchMedia('(min-width: 52rem)').matches && !isWeak();
    element.src = `${FILM}-${large ? '1080' : '720'}.mp4`;
    return () => {
      rescue.current?.abort();
      rescue.current = null;
      failures.current = 0;
      element.removeAttribute('src');
      element.load();
    };
  }, [mounted]);

  // It plays only while it can be seen, and never talks from off the screen.
  useEffect(() => {
    const element = frame.current;
    const film = video.current;
    if (!mounted || !element || !film) return;
    const playSilently = () => {
      // Autoplay can still be refused (Low Power Mode on iPhone): then the still stays.
      if (visible.current && !sound && film.paused) film.play().catch(() => undefined);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible.current = entry?.isIntersecting === true;
      if (visible.current) playSilently();
      else film.pause();
    });
    observer.observe(element);
    // Asked too early, a browser may refuse: ask again once there is something to play.
    film.addEventListener('canplay', playSilently);
    return () => {
      observer.disconnect();
      film.removeEventListener('canplay', playSilently);
    };
  }, [mounted, sound]);

  // Safari on iPhone allows sound only when `play` is called during the tap itself, so the video
  // is put on the page at once and started here, not in an effect.
  const playWithSound = () => {
    flushSync(() => {
      setMounted(true);
      setSound(true);
    });
    const element = video.current;
    if (!element) return;
    element.muted = false;
    if (element.currentTime > 0) element.currentTime = 0;
    element.play().catch(() => undefined);
    element.focus({ preventScroll: true });
  };

  // Back to the still and its button, to try again.
  const giveUp = () => {
    setMounted(false);
    setReady(false);
    setSound(false);
  };

  // The player on iPhone can give up on a film it streams. Someone who pressed play still gets it:
  // it is streamed once more, then fetched whole. Always in the same video, which Safari keeps
  // allowing to play with sound because it was the one tapped; a new one would need a new tap.
  const recover = () => {
    const element = video.current;
    if (!sound || !element || failures.current >= 2) {
      giveUp();
      return;
    }
    failures.current += 1;
    console.warn('The film stopped:', element.error?.code, element.error?.message);
    const address = element.src;
    const resumeAt = element.currentTime;
    const playFrom = (source: string) => {
      element.src = source;
      if (resumeAt > 0) element.currentTime = resumeAt;
      if (visible.current) element.play().catch(() => undefined);
    };
    if (failures.current === 1) {
      playFrom(address);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    rescue.current = controller;
    fetch(address, { signal })
      .then((response) => {
        if (!response.ok) throw new Error(`The film answered ${String(response.status)}`);
        return response.blob();
      })
      .then((file) => {
        if (signal.aborted) return;
        const url = URL.createObjectURL(file);
        signal.addEventListener('abort', () => {
          URL.revokeObjectURL(url);
        });
        playFrom(url);
      })
      .catch(() => {
        if (!signal.aborted) giveUp();
      });
  };

  return (
    <div className={styles['film']} data-film>
      <div ref={frame} className={styles['filmFrame']}>
        <Image
          src={STILL}
          alt={say({
            en: 'Three phones display different Everlune wedding invitation designs.',
            ar: 'ثلاثة هواتف تعرض تصاميم مختلفة لدعوات زفاف Everlune.',
          })}
          fill
          sizes="(min-width: 70rem) 1040px, 95vw"
          className={styles['filmStill']}
        />
        {mounted && (
          <video
            ref={video}
            className={styles['filmVideo']}
            aria-label={say({ en: 'The Everlune film', ar: 'فيلم Everlune' })}
            muted={!sound}
            loop={!sound}
            controls={sound}
            playsInline
            preload="auto"
            data-ready={ready || sound || undefined}
            onPlaying={() => {
              setReady(true);
            }}
            onError={recover}
          >
            <track kind="captions" src="/film/everlune-v2.en.vtt" srcLang="en" label="English" />
            <track
              kind="subtitles"
              src="/film/everlune-v2.ar.vtt"
              srcLang="ar"
              label="العربية"
              default={page === 'ar'}
            />
          </video>
        )}
        {!sound && (
          <button
            type="button"
            className={styles['filmPlay']}
            aria-label={say({ en: 'Play the film with sound', ar: 'شغّل الفيلم بالصوت' })}
            onClick={playWithSound}
          >
            <span>
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M8 5.5v13l10.5-6.5Z" />
              </svg>
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
