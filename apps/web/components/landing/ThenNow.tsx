'use client';

import Image from 'next/image';
import { useState } from 'react';
import styles from './Landing.module.css';

interface Side {
  readonly src: string;
  readonly alt: string;
  readonly label: string;
  /** Mirror the photo so the subject faces the divider. */
  readonly flip?: boolean;
}

/** Drag (or use the arrow keys) to compare a childhood photo with the wedding-day photo. */
export function ThenNow({ then, now }: { readonly then: Side; readonly now: Side }) {
  const [position, setPosition] = useState(50);
  return (
    <figure
      className={styles['compare']}
      style={{ '--pos': `${String(position)}%` } as React.CSSProperties}
    >
      <div className={styles['compareStage']}>
        <Image
          src={now.src}
          alt={now.alt}
          fill
          sizes="(min-width: 64rem) 420px, 90vw"
          className={styles['compareImage']}
          data-flip={now.flip ? '' : undefined}
        />
        <div className={styles['compareThen']}>
          <Image
            src={then.src}
            alt={then.alt}
            fill
            sizes="(min-width: 64rem) 420px, 90vw"
            className={styles['compareImage']}
          />
        </div>
        <span className={styles['compareLabel']} data-side="then" aria-hidden="true">
          {then.label}
        </span>
        <span className={styles['compareLabel']} data-side="now" aria-hidden="true">
          {now.label}
        </span>
        <span className={styles['compareHandle']} aria-hidden="true" />
        <input
          type="range"
          min={0}
          max={100}
          value={position}
          onChange={(event) => {
            setPosition(Number(event.target.value));
          }}
          className={styles['compareRange']}
          aria-label={`Compare ${then.label} and ${now.label}`}
        />
      </div>
    </figure>
  );
}
