'use client';

import { useRef, useState } from 'react';
import type { PortraitResult } from '@/lib/server/portrait';
import { photoUrl } from './photos';
import { useEditor } from './state';
import styles from './Editor.module.css';

const PAINTING = 'We are painting the two of you as children.';

/** What went wrong with the portrait, and another try. */
function Missing({ message, onRetry }: { readonly message: string; readonly onRetry: () => void }) {
  return (
    <div className={styles['portraitFailed']}>
      <p>Your invitation is live, but the portrait of you two as children is missing. {message}</p>
      <button type="button" className={styles['secondary']} onClick={onRetry}>
        Try again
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
  const { portrait } = useEditor();
  const { status, retry } = useRetry();
  return (
    <div ref={status} tabIndex={-1} role="status" className={styles['portraitStatus']}>
      {portrait?.status === 'pending' && (
        <p className={styles['portraitPending']}>
          <span className={styles['smallMoon']} aria-hidden="true" />
          {PAINTING} It joins your live invitation by itself, usually within a minute.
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
  const [loaded, setLoaded] = useState(false);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- uploaded media, sized by the record
    <img
      src={photoUrl(portrait)}
      width={portrait.width}
      height={portrait.height}
      alt={names ? `${names} as children` : 'The two of you as children'}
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
              ? 'The two of you as children. It opens your story.'
              : `${PAINTING} It joins your invitation by itself, usually within a minute. If you leave first, we finish it next time you open the editor.`}
          </p>
        </>
      )}
      {portrait?.status === 'failed' && <Missing message={portrait.message} onRetry={retry} />}
    </div>
  );
}
