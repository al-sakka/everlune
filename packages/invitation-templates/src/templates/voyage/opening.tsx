'use client';

import {
  useEffect,
  useId,
  useInsertionEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { audioSupported, music, openingSound } from './opening-audio';
import { clearKeptClosed, nextEnvelopeKeptClosed } from '../../shared/opening/opening-navigation';
import { sealsOnArrival } from '../../shared/opening/opening-script';
import { Cloud, PaperPlane, Postmark, Skyline } from './ornaments';
import styles, { islandStylesheet } from './opening.island';

export interface OpeningLabels {
  /** Shown when no guest name is given. */
  readonly invited: string;
  /** Guest greeting with a literal `{guest}` placeholder, filled on the client. */
  readonly dear: string;
  readonly hint: string;
  readonly action: string;
  /** Label under the scroll cue. */
  readonly scroll: string;
  readonly playMusic: string;
  readonly pauseMusic: string;
}

export interface OpeningProps {
  /** localStorage key recording that this device has opened this invitation. */
  readonly storageKey: string;
  /** Whether the opening may be shown at all (full motion only). */
  readonly envelope: boolean;
  readonly initials: readonly [string, string];
  readonly date: string;
  readonly labels: OpeningLabels;
}

type Phase = 'idle' | 'closed' | 'opening' | 'done';

const MUSIC_PREFERENCE = 'everlune:music';

const storage = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Private mode or blocked storage: the opening simply shows again next time.
    }
  },
};

/** `?to=Sara` (or `?guest=`) personalises the opening. Plain text, trimmed and bounded. */
const guestFromUrl = (): string | null => {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('to') ?? params.get('guest');
  if (!raw) return null;
  const name = raw.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
  return name || null;
};

/** A value only the browser knows: `onServer` during SSR and hydration, then the real one. */
const neverChanges = () => () => undefined;
const useClientValue = <T,>(read: () => T, onServer: T): T =>
  useSyncExternalStore(neverChanges, read, () => onServer);

/** Whether the guest has scrolled away from the top: hides the scroll cue. */
const subscribeScroll = (onChange: () => void) => {
  window.addEventListener('scroll', onChange, { passive: true });
  return () => {
    window.removeEventListener('scroll', onChange);
  };
};
const scrolledAway = () => window.scrollY > 24;

const injectStylesheet = () => {
  if (document.getElementById(islandStylesheet.id)) return;
  const style = document.createElement('style');
  style.id = islandStylesheet.id;
  style.textContent = islandStylesheet.css;
  document.head.append(style);
};

/**
 * Client island: a boarding pass for two. A tap tears off the stub along its
 * perforation, a paper plane takes off across the ticket and the page opens behind it.
 * It also carries the music toggle and the scroll cue.
 *
 * The decision to show it is made before first paint by `openingScript` (it sets
 * `data-envelope` on <html>, which hides the page), so returning guests never see a flash of
 * it. This component renders nothing on the server; after mount it shows the opening if the
 * script asked for it, and the music toggle otherwise / once opened.
 */
export function Opening({ storageKey, envelope, initials, date, labels }: OpeningProps) {
  const hydrated = useClientValue(() => true, false);
  const guest = useClientValue(guestFromUrl, null);
  const musicAvailable = useClientValue(
    () => audioSupported() && window.self === window.top,
    false,
  );
  // Whether the page arrives closed: marked by the inline script on a full load, decided here
  // on a client-side navigation. Only consulted before it is opened.
  const sealed = useClientValue(
    () =>
      envelope &&
      (document.documentElement.dataset['envelope'] !== undefined || sealsOnArrival(storageKey)),
    false,
  );
  // Decided once, at mount: a page reached with the opening kept closed (see
  // opening-navigation.ts) never shows it. Always false on the server and on a full load.
  const [keptClosed] = useState(() => typeof window !== 'undefined' && nextEnvelopeKeptClosed());
  const [stage, setStage] = useState<'sealed' | 'opening' | 'open'>('sealed');
  const phase: Phase = !hydrated
    ? 'idle'
    : stage === 'opening'
      ? 'opening'
      : stage === 'sealed' && sealed && !keptClosed
        ? 'closed'
        : 'done';
  const [playing, setPlaying] = useState(false);
  const scrolled = useSyncExternalStore(subscribeScroll, scrolledAway, () => false);
  const titleId = useId();
  const hostRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLSpanElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Before paint, so the opening never shows unstyled.
  useInsertionEffect(injectStylesheet, []);

  // The music belongs to this invitation: it stops when the guest leaves it, whether by a
  // client-side navigation (unmount) or by leaving the page.
  useEffect(() => {
    const pending = timers.current;
    const leave = () => {
      music.stop();
    };
    window.addEventListener('pagehide', leave);
    return () => {
      pending.forEach(clearTimeout);
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, []);

  useEffect(clearKeptClosed, []);

  // Before paint: hides the page behind the opening (and cancels the script's fallback).
  useLayoutEffect(() => {
    if (phase === 'closed') {
      document.documentElement.dataset['envelope'] = 'on';
      // Focus moves into the dialog (announcing it); Tab reaches its button. Not when
      // framed (the homepage phone preview): that would pull focus out of the host page.
      if (window.self === window.top) hostRef.current?.focus({ preventScroll: true });
    }
  }, [phase]);

  // Returning guests: music cannot autoplay, so it starts with their first tap or key press
  // (unless they turned it off before).
  useEffect(() => {
    if (phase !== 'done' || !musicAvailable || music.playing) return;
    if (storage.get(MUSIC_PREFERENCE) === 'off') return;
    const events = ['pointerup', 'keydown', 'touchend'] as const;
    const begin = (event: Event) => {
      // The toggle handles its own taps.
      if (event.target instanceof Element && event.target.closest('[data-music]')) return;
      void music.start().then((started) => {
        if (!started) return;
        setPlaying(true);
        events.forEach((event) => {
          window.removeEventListener(event, begin, true);
        });
      });
    };
    events.forEach((event) => {
      window.addEventListener(event, begin, true);
    });
    return () => {
      events.forEach((event) => {
        window.removeEventListener(event, begin, true);
      });
    };
  }, [phase, musicAvailable]);

  const after = (ms: number, run: () => void) => {
    timers.current.push(setTimeout(run, ms));
  };

  /** `byGuest`: a real tap or key press. Scripted opening (the homepage preview) stays silent. */
  const open = (byGuest: boolean) => {
    if (phase !== 'closed') return;
    const host = hostRef.current;
    const cover = coverRef.current;
    if (host && cover) {
      // How far the growing light must travel, and how large it must get, to fill the screen.
      const rect = cover.getBoundingClientRect();
      const reach = Math.hypot(innerWidth, innerHeight) / Math.min(rect.width, rect.height);
      host.style.setProperty('--cover', String(reach * 1.08));
      host.style.setProperty('--dx', `${innerWidth / 2 - (rect.left + rect.width / 2)}px`);
      host.style.setProperty('--dy', `${innerHeight / 2 - (rect.top + rect.height / 2)}px`);
    }
    if (byGuest) openingSound();
    storage.set(storageKey, '1');
    setStage('opening');
    if (musicAvailable && storage.get(MUSIC_PREFERENCE) !== 'off') {
      after(900, () => {
        void music.start().then(setPlaying);
      });
    }
    after(2600, () => {
      const root = document.documentElement;
      window.scrollTo({ top: 0, behavior: 'instant' });
      root.dataset['opened'] = '';
      delete root.dataset['envelope'];
    });
    after(3300, () => {
      setStage('open');
    });
  };

  // Escape, or Enter/Space while the dialog itself has focus (as on arrival), opens it too.
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  });
  useEffect(() => {
    if (phase !== 'closed') return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      const onDialog = document.activeElement === hostRef.current;
      if (event.key === 'Escape' || (onDialog && (event.key === 'Enter' || event.key === ' '))) {
        event.preventDefault();
        openRef.current(event.isTrusted);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [phase]);

  const toggleMusic = () => {
    if (music.playing) {
      music.stop();
      setPlaying(false);
      storage.set(MUSIC_PREFERENCE, 'off');
    } else {
      storage.set(MUSIC_PREFERENCE, 'on');
      void music.start().then(setPlaying);
    }
  };

  const [before, afterName] = labels.dear.split('{guest}');

  return (
    <div data-opening="" className={styles.root}>
      {phase === 'closed' || phase === 'opening' ? (
        <div
          ref={hostRef}
          className={styles.host}
          data-state={phase}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
        >
          <p id={titleId} className={styles.to}>
            {guest ? (
              <>
                {before}
                <bdi>{guest}</bdi>
                {afterName}
              </>
            ) : (
              labels.invited
            )}
          </p>
          {/* The boarding pass is drawn; the button over it is what assistive technology sees. */}
          <div className={styles.art}>
            <span className={styles.sky}>
              <Skyline className={styles.city} />
              <Cloud className={styles.cloud} />
              <Cloud className={`${styles.cloud} ${styles.cloudFar}`} />
            </span>
            <span className={styles.pass} aria-hidden="true">
              <span className={styles.band} />
              <span className={styles.leg}>
                <span className={styles.stop}>{initials[0]}</span>
                <span className={styles.hop} />
                <span className={styles.stop}>{initials[1]}</span>
              </span>
              <span className={styles.date}>{date}</span>
              <Postmark className={styles.postmark} />
            </span>
            <span className={styles.stub}>
              <span className={styles.barcode} />
            </span>
            <PaperPlane className={styles.plane} />
            <span ref={coverRef} className={styles.cover} />
            <button
              type="button"
              className={styles.tap}
              aria-label={labels.action}
              onClick={(event) => {
                open(event.nativeEvent.isTrusted);
              }}
            />
          </div>
          <p className={styles.hint} aria-hidden="true">
            {labels.hint}
          </p>
        </div>
      ) : null}
      {phase === 'done' ? (
        <div className={styles.cue} data-hidden={scrolled ? '' : undefined} aria-hidden="true">
          <span className={styles.mouse} />
          <span className={styles.chevron} />
          <span className={styles.cueLabel}>{labels.scroll}</span>
        </div>
      ) : null}
      {phase === 'done' && musicAvailable ? (
        <button
          type="button"
          className={styles.music}
          data-music=""
          aria-pressed={playing}
          aria-label={playing ? labels.pauseMusic : labels.playMusic}
          title={playing ? labels.pauseMusic : labels.playMusic}
          onClick={toggleMusic}
        >
          <span className={styles.bars} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
        </button>
      ) : null}
    </div>
  );
}
