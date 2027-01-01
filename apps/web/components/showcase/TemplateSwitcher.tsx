'use client';

import { keepNextEnvelopeClosed } from '@everlune/invitation-templates/opening-navigation';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useState } from 'react';
import { useSay } from '@/components/language/LanguageProvider';
import { LanguageSwitch } from '@/components/language/LanguageSwitch';
import { localHref, type Language } from '@/lib/language';
import { PRICE } from '@/lib/pricing';
import {
  createHref,
  moodsOf,
  showcaseHref,
  showcaseStyle,
  type ShowcaseTemplateId,
} from '@/lib/showcase-templates';
import styles from './Showcase.module.css';

/**
 * Where the visitor was when they switched styles. Each template's world has a different
 * length, so the position is kept as a fraction of the world (or, past the world, as the
 * distance into the closing section). Module state survives client-side navigation.
 */
type StoryPosition = { readonly world: number } | { readonly after: number };
let pending: StoryPosition | undefined;

const worldBounds = () => {
  const world = document.querySelector<HTMLElement>('.sw-world');
  if (!world) return undefined;
  const top = world.getBoundingClientRect().top + window.scrollY;
  const range = Math.max(0, world.offsetHeight - window.innerHeight);
  return { top, range };
};

const capture = (): StoryPosition | undefined => {
  const bounds = worldBounds();
  if (!bounds) return undefined;
  const offset = window.scrollY - bounds.top;
  if (offset > bounds.range) return { after: offset - bounds.range };
  return { world: bounds.range > 0 ? Math.max(0, offset / bounds.range) : 0 };
};

const restore = (position: StoryPosition) => {
  const bounds = worldBounds();
  if (!bounds) return;
  const top =
    'world' in position
      ? bounds.top + position.world * bounds.range
      : bounds.top + bounds.range + position.after;
  window.scrollTo({ top, behavior: 'instant' });
};

/** Below this viewport height every scene reaches the floating call to action's band. */
const SHORT_SCREEN_PX = 640;

/** Sun and moon glyphs for the light and dark styles. */
function ModeIcon({ icon }: { readonly icon: 'sun' | 'moon' }) {
  return (
    <svg
      className={styles['switcherIcon']}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {icon === 'sun' ? (
        <>
          <circle cx="12" cy="12" r="4.2" />
          <path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8" />
        </>
      ) : (
        <path d="M20 14.6A8.2 8.2 0 0 1 9.4 4a8.2 8.2 0 1 0 10.6 10.6Z" />
      )}
    </svg>
  );
}

export function TemplateSwitcher({
  current,
  written,
}: {
  readonly current: ShowcaseTemplateId;
  /** The language the example below is in. */
  readonly written: Language;
}) {
  const say = useSay();
  // Runs after the new template's DOM is committed, before paint: no flash at the old offset.
  useLayoutEffect(() => {
    if (!pending) return;
    const position = pending;
    pending = undefined;
    restore(position);
  }, [current, written]);

  // The floating call to action stays with the guest through every scene, RSVP included. On
  // short screens (an iPhone SE, or any phone with its browser toolbars showing) every scene
  // reaches down to it: there it waits out of the way while the guest reads on and returns when
  // they scroll back up, as the browser's own toolbars do.
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    let frame = 0;
    let lastY = window.scrollY;
    let travel = 0;
    let goingUp = false;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      const delta = y - lastY;
      lastY = y;
      // Small reversals (a paced glide settling on its stop) do not count as scrolling back.
      travel = Math.sign(delta) === Math.sign(travel) ? travel + delta : delta;
      if (travel <= -24) goingUp = true;
      else if (travel >= 24) goingUp = false;
      const short = window.innerHeight < SHORT_SCREEN_PX;
      setTucked(short && !goingUp);
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, [current]);

  return (
    <>
      <nav
        className={styles['switcher']}
        aria-label={say({ en: 'Choose light or dark', ar: 'اختر المظهر الفاتح أو الداكن' })}
        data-site
        data-example-language={written}
      >
        <Link
          href={localHref('/', written)}
          className={styles['home']}
          aria-label={say({ en: 'Everlune home', ar: 'Everlune، الصفحة الرئيسية' })}
        >
          <svg
            className={styles['homeIcon']}
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </Link>
        <ul className={styles['switcherList']}>
          {moodsOf(showcaseStyle(current).template).map((template) => (
            <li key={template.id}>
              <Link
                href={localHref(showcaseHref(template.id), written)}
                // Another look at the same example: Back leaves it, not to the look before.
                replace
                scroll={false}
                className={styles['switcherLink']}
                aria-current={template.id === current ? 'page' : undefined}
                onClick={() => {
                  if (template.id === current) return;
                  pending = capture();
                  // A light/dark toggle within the same example: no envelope over the story.
                  keepNextEnvelopeClosed();
                }}
              >
                <ModeIcon icon={template.icon} />
                <span className={styles['switcherText']}>{say(template.label)}</span>
              </Link>
            </li>
          ))}
        </ul>
        <LanguageSwitch
          short
          className={styles['language']}
          onTurn={() => {
            // The same place in the story, in the other language, without the envelope over it.
            pending = capture();
            keepNextEnvelopeClosed();
          }}
        />
      </nav>
      {/* Visitors can act at any point of the story, not only at the end. */}
      <aside
        className={styles['useBar']}
        aria-label={say({ en: 'Choose this design', ar: 'اختر هذا التصميم' })}
        data-site
        data-hidden={tucked || undefined}
      >
        <Link href={createHref(current)} className={styles['useLink']} prefetch={false}>
          {say({ en: 'Choose this design', ar: 'اختر هذا التصميم' })}{' '}
          <span className={styles['usePrice']}>· {say(PRICE.label)}</span>
        </Link>
      </aside>
    </>
  );
}
