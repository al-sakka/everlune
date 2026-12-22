'use client';

import { keepNextEnvelopeClosed } from '@everlune/invitation-templates/opening-navigation';
import Link from 'next/link';
import { useEffect, useLayoutEffect, useState } from 'react';
import { PRICE } from '@/lib/pricing';
import {
  createHref,
  SHOWCASE_TEMPLATES,
  showcaseHref,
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

export function TemplateSwitcher({ current }: { readonly current: ShowcaseTemplateId }) {
  // Runs after the new template's DOM is committed, before paint: no flash at the old offset.
  useLayoutEffect(() => {
    if (!pending) return;
    const position = pending;
    pending = undefined;
    restore(position);
  }, [current]);

  // The closing section has its own template links; the pill steps aside so it never covers
  // the call to action on small screens.
  const [ending, setEnding] = useState(false);
  useEffect(() => {
    const target = document.querySelector('[data-showcase-ending]');
    if (!target) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setEnding(entry?.isIntersecting ?? false);
      },
      { rootMargin: '0px 0px -40% 0px' },
    );
    observer.observe(target);
    return () => {
      observer.disconnect();
    };
  }, [current]);

  return (
    <>
      <nav
        className={styles['switcher']}
        aria-label="Choose light or dark"
        data-hidden={ending || undefined}
      >
        <Link href="/" className={styles['home']} aria-label="Everlune home">
          <span aria-hidden="true">←</span>
        </Link>
        <ul className={styles['switcherList']}>
          {SHOWCASE_TEMPLATES.map((template) => (
            <li key={template.id}>
              <Link
                href={showcaseHref(template.id)}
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
                <span className={styles['switcherText']}>{template.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {/* Visitors can act at any point of the story, not only at the end. */}
      <div className={styles['useBar']} data-hidden={ending || undefined}>
        <Link href={createHref(current)} className={styles['useLink']} prefetch={false}>
          Use this template <span className={styles['usePrice']}>· {PRICE.label}</span>
        </Link>
      </div>
    </>
  );
}
