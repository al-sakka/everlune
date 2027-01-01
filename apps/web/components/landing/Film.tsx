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
      element.removeAttribute('src');
      element.load();
    };
  }, [mounted]);

  // It plays only while it can be seen, and never talks from off the screen.
  useEffect(() => {
    const element = frame.current;
    const film = video.current;
    if (!mounted || !element || !film) return;
    let visible = false;
    const playSilently = () => {
      // Autoplay can still be refused (Low Power Mode on iPhone): then the still stays.
      if (visible && !sound && film.paused) film.play().catch(() => undefined);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting === true;
      if (visible) playSilently();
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

  return (
    <div className={styles['film']} data-film>
      <div ref={frame} className={styles['filmFrame']}>
        <Image
          src={STILL}
          alt={say({
            en: 'Everlune: your story is the invitation. Three phones show invitations in different designs.',
            ar: 'Everlune: حكايتكما هي الدعوة. ثلاثة هواتف تعرض دعوات بتصاميم مختلفة.',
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
            onError={() => {
              // Back to the still and its button, to try again.
              setMounted(false);
              setReady(false);
              setSound(false);
            }}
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
