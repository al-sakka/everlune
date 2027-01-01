'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useSay } from '@/components/language/LanguageProvider';
import { PRICE } from '@/lib/pricing';
import styles from './Landing.module.css';

/**
 * Phones only: once the hero's button has scrolled away, a compact one stays in reach. It steps
 * aside again at the final call to action, which has its own.
 */
export function StickyCta({ href }: { readonly href: string }) {
  const say = useSay();
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const hero = document.querySelector('[data-landing-hero]');
    const end = document.querySelector('[data-landing-end]');
    if (!hero || !end) return;
    let pastHero = false;
    let atEnd = false;
    const update = () => {
      setShown(pastHero && !atEnd);
    };
    const heroObserver = new IntersectionObserver(([entry]) => {
      pastHero = !(entry?.isIntersecting ?? true);
      update();
    });
    const endObserver = new IntersectionObserver(([entry]) => {
      atEnd = entry?.isIntersecting ?? false;
      update();
    });
    heroObserver.observe(hero);
    endObserver.observe(end);
    return () => {
      heroObserver.disconnect();
      endObserver.disconnect();
    };
  }, []);

  return (
    <div
      className={styles['sticky']}
      data-sticky-cta
      data-glide="bar"
      data-shown={shown || undefined}
    >
      <Link
        href={href}
        className={styles['stickyLink']}
        prefetch={false}
        tabIndex={shown ? undefined : -1}
      >
        {say({ en: 'Make your invitation', ar: 'أنشئ دعوتك' })} · {say(PRICE.label)}
      </Link>
    </div>
  );
}
