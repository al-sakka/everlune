'use client';

import { useRef, useState } from 'react';
import { useSay } from '@/components/language/LanguageProvider';
import type { Words } from '@/lib/language';
import type { PortraitResult } from '@/lib/server/portrait';
import { photoUrl } from './photos';
import { useEditor } from './state';
import styles from './Editor.module.css';

const PAINTING = {
  en: 'We are painting the two of you as children.',
  ar: 'نرسم الآن صورتكما في طفولتكما.',
};

/** What went wrong with the portrait, and another try. */
function Missing({ message, onRetry }: { readonly message: Words; readonly onRetry: () => void }) {
  const say = useSay();
  return (
    <div className={styles['portraitFailed']}>
      <p>
        {say({
          en: 'Your invitation is live, but the portrait of you two as children is missing.',
          ar: 'دعوتك منشورة، لكن صورتكما في طفولتكما ناقصة.',
        })}{' '}
        {say(message)}
      </p>
      <button type="button" className={styles['secondary']} onClick={onRetry}>
        {say({ en: 'Try again', ar: 'حاول مرة أخرى' })}
      </button>
    </div>
  );
}

/** Asks for the portrait again. The button leaves with its message, so focus moves to the news. */
const useRetry = () => {
  const { followPortrait } = useEditor();
  const status = useRef<HTMLDivElement>(null);
  const retry = () => {
    status.current?.focus({ preventScroll: true });
    followPortrait({ status: 'pending' });
  };
  return { status, retry };
};

/** On the editor's steps: a line while the portrait is being painted, or that it is missing. */
export function PortraitStatus() {
  const say = useSay();
  const { portrait } = useEditor();
  const { status, retry } = useRetry();
  return (
    <div ref={status} tabIndex={-1} role="status" className={styles['portraitStatus']}>
      {portrait?.status === 'pending' && (
        <p className={styles['portraitPending']}>
          <span className={styles['smallMoon']} aria-hidden="true" />
          {say(PAINTING)}{' '}
          {say({
            en: 'It joins your live invitation by itself, usually within a minute.',
            ar: 'ستنضم إلى دعوتك المنشورة وحدها، خلال دقيقة عادةً.',
          })}
        </p>
      )}
      {portrait?.status === 'failed' && <Missing message={portrait.message} onRetry={retry} />}
    </div>
  );
}

/** The portrait, once its picture has loaded, opening out of the moon that stood in for it. */
function Reveal({
  portrait,
  names,
}: {
  readonly portrait: Extract<PortraitResult, { status: 'ready' }>['portrait'];
  readonly names: string;
}) {
  const say = useSay();
  const [loaded, setLoaded] = useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- uploaded media, sized by the record
    <img
      src={photoUrl(portrait)}
      width={portrait.width}
      height={portrait.height}
      alt={
        names
          ? say({ en: `${names} as children`, ar: `${names} في طفولتهما` })
          : say({ en: 'The two of you as children', ar: 'أنتما في طفولتكما' })
      }
      data-loaded={loaded || undefined}
      onLoad={() => {
        setLoaded(true);
      }}
    />
  );
}

/**
 * On the published screen, under the good news: a night with a glowing moon while the portrait is
 * painted, then the portrait in its place.
 */
export function PortraitMoment({ names }: { readonly names: string }) {
  const say = useSay();
  const { portrait } = useEditor();
  const { status, retry } = useRetry();
  return (
    <div ref={status} tabIndex={-1} role="status" className={styles['moment']}>
      {(portrait?.status === 'pending' || portrait?.status === 'ready') && (
        <>
          <div className={styles['night']}>
            <span className={styles['nightMoon']} aria-hidden="true" />
            {portrait.status === 'ready' && <Reveal portrait={portrait.portrait} names={names} />}
          </div>
          <p className={styles['momentText']}>
            {portrait.status === 'ready'
              ? say({
                  en: 'The two of you as children. It opens your story.',
                  ar: 'أنتما في طفولتكما. بها تبدأ حكايتكما.',
                })
              : say({
                  en: `${PAINTING.en} It joins your invitation by itself, usually within a minute. If you leave first, we finish it next time you open the editor.`,
                  ar: `${PAINTING.ar} ستنضم إلى دعوتك وحدها، خلال دقيقة عادةً. إن غادرت قبلها، نكملها عندما تفتح المحرر مرة أخرى.`,
                })}
          </p>
        </>
      )}
      {portrait?.status === 'failed' && <Missing message={portrait.message} onRetry={retry} />}
    </div>
  );
}
