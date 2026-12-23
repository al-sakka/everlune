'use client';

import {
  useEffect,
  useId,
  useInsertionEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from 'react';
import { audioSupported, music, sealSound } from './opening-audio';
import { clearKeptClosed, nextEnvelopeKeptClosed } from './opening-navigation';
import { openingScript, sealsOnArrival } from './opening-script';
import styles, { islandStylesheet } from './opening.island';

export interface OpeningLabels {
  /** Shown above the envelope when no guest name is given. */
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
  /** Whether the envelope may be shown at all (full motion only). */
  readonly envelope: boolean;
  readonly names: string;
  readonly initials: readonly [string, string];
  readonly date: string;
  readonly labels: OpeningLabels;
}

type Phase = 'idle' | 'closed' | 'opening' | 'done';

const MUSIC_PREFERENCE = 'everlune:music';
/** Sparks thrown from the breaking seal: angle and reach. */
const SPARKS = Array.from({ length: 14 }, (_, index) => ({
  a: `${(index * 360) / 14 + (index % 3) * 9}deg`,
  r: 0.55 + ((index * 7) % 5) * 0.12,
  d: index % 4,
}));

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
      // Private mode or blocked storage: the envelope simply shows again next time.
    }
  },
};

/** `?to=Sara` (or `?guest=`) personalises the envelope. Plain text, trimmed and bounded. */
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
 * Client island: the wax-sealed envelope that opens into the invitation, and the music toggle.
 *
 * The decision to show the envelope is made before first paint by `openingScript` (it sets
 * `data-envelope` on <html>, which hides the page), so returning guests never see a flash of
 * it. This component renders nothing on the server; after mount it shows the envelope if the
 * script asked for it, and the music toggle otherwise / once opened.
 */
export function Opening({ storageKey, envelope, names, initials, date, labels }: OpeningProps) {
  const hydrated = useClientValue(() => true, false);
  const guest = useClientValue(guestFromUrl, null);
  const musicAvailable = useClientValue(
    () => audioSupported() && window.self === window.top,
    false,
  );
  // Whether the page arrives sealed: marked by the inline script on a full load, decided here
  // on a client-side navigation. Only consulted before the envelope is opened.
  const sealed = useClientValue(
    () =>
      envelope &&
      (document.documentElement.dataset['envelope'] !== undefined || sealsOnArrival(storageKey)),
    false,
  );
  // Decided once, at mount: a page reached with the envelope kept closed (see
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
  const cardRef = useRef<HTMLSpanElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  // Before paint, so the envelope never shows unstyled.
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

  // Before paint: hides the page behind the envelope (and cancels the script's fallback).
  useLayoutEffect(() => {
    if (phase === 'closed') {
      document.documentElement.dataset['envelope'] = 'on';
      // Focus moves into the dialog (announcing it); Tab reaches the envelope button. Not when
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
    const card = cardRef.current;
    if (host && card) {
      // Where the card must travel, and how large it must grow, to cover the screen.
      const rect = card.getBoundingClientRect();
      const cover = Math.max(innerWidth / rect.width, innerHeight / rect.height) * 1.08;
      host.style.setProperty('--cover', String(cover));
      host.style.setProperty('--dx', `${innerWidth / 2 - (rect.left + rect.width / 2)}px`);
      host.style.setProperty('--dy', `${innerHeight / 2 - (rect.top + rect.height / 2)}px`);
    }
    if (byGuest) sealSound();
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
          {/* The envelope is drawn; the button over it is what assistive technology sees. */}
          <div className={styles.envelope}>
            <span className={styles.glow} />
            <span className={styles.back} />
            <span ref={cardRef} className={styles.card} aria-hidden="true">
              <span className={styles.cardInner}>
                <span className={styles.cardNames}>{names}</span>
                <span className={styles.cardRule} />
                <span className={styles.cardDate}>{date}</span>
              </span>
            </span>
            <span className={styles.pocket} />
            <span className={styles.flapWrap}>
              <span className={styles.flap} />
            </span>
            <span className={styles.seal} aria-hidden="true">
              {[0, 1].map((half) => (
                <span key={half} className={styles.half}>
                  <span className={styles.mono}>
                    {initials[0]}
                    <small>&amp;</small>
                    {initials[1]}
                  </span>
                </span>
              ))}
              <span className={styles.sparks}>
                {SPARKS.map((spark) => (
                  <i
                    key={spark.a}
                    style={{ '--a': spark.a, '--r': spark.r, '--d': spark.d } as CSSProperties}
                  />
                ))}
              </span>
            </span>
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

/**
 * Renders `openingScript` into the server HTML, where it runs before first paint. It is left
 * out of client renders: scripts created by React on the client never run (and React warns),
 * and on client-side navigations `Opening` makes the same decision itself.
 */
export function OpeningGate({ storageKey }: { readonly storageKey: string }) {
  const hydrated = useClientValue(() => true, false);
  if (hydrated) return null;
  return <script dangerouslySetInnerHTML={{ __html: openingScript(storageKey) }} />;
}
