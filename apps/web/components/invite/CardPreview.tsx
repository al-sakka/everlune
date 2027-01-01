'use client';

import { useEffect, useRef } from 'react';
import { useSay } from '@/components/language/LanguageProvider';
import type { Language } from '@/lib/language';
import { type CardSource, TALL_CARD } from '@/lib/invite/card';
import { type CardAssets, drawTallCard, loadCardFonts } from './draw-card';
import styles from './Invite.module.css';

const PRESS_MS = 520;

/**
 * The guest's photo, live: the name appears as it is typed, and the seal is pressed into the card
 * when the invitation is signed (`number` arrives).
 */
export function CardPreview({
  source,
  assets,
  language,
  name,
  number,
}: {
  readonly source: CardSource;
  /** Null while the photo loads. */
  readonly assets: CardAssets | null;
  /** The invitation's. */
  readonly language: Language;
  readonly name: string;
  readonly number: string | null;
}) {
  const say = useSay();
  const canvas = useRef<HTMLCanvasElement>(null);
  const pressed = useRef<string | null>(null);

  useEffect(() => {
    if (!assets) return;
    const run = { cancelled: false, frame: 0 };
    void loadCardFonts(source.details, name, language).then(() => {
      const ctx = canvas.current?.getContext('2d');
      if (run.cancelled || !ctx) return;
      const input = { ...source, assets, language, guest: { name, number } };
      const isNew = number !== null && pressed.current !== number;
      pressed.current = number;
      if (!isNew || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        drawTallCard(ctx, input, number === null ? 0 : 1);
        return;
      }
      const from = performance.now();
      const step = (now: number) => {
        const t = Math.min(1, Math.max(0, now - from) / PRESS_MS);
        drawTallCard(ctx, input, Math.max(0.01, 1 - (1 - t) ** 4));
        if (t < 1) run.frame = requestAnimationFrame(step);
      };
      run.frame = requestAnimationFrame(step);
    });
    return () => {
      run.cancelled = true;
      cancelAnimationFrame(run.frame);
    };
  }, [source, assets, language, name, number]);

  const { details } = source;
  return (
    <div
      role="img"
      aria-label={say({
        en: `Photo for ${name || 'your guest'}: ${details.couple}, ${details.date}, ${details.time}, ${details.venue}`,
        ar: `صورة ${name || 'ضيفك'}: ${details.couple}، ${details.date}، ${details.time}، ${details.venue}`,
      })}
    >
      <canvas
        ref={canvas}
        className={styles['card']}
        width={TALL_CARD.width}
        height={TALL_CARD.height}
      />
    </div>
  );
}
