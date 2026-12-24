'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import styles from './Landing.module.css';
import { StatusBar } from './StatusBar';

const noSubscription = () => () => undefined;
const motionAllowed = () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A phone playing the real invitation, exactly as a guest receives it: the envelope appears,
 * is opened, and the story glides through to the countdown and RSVP, then loops. It is a video
 * recorded from the real rendering (scripts/record-showcase-tour.mjs): a live page framed
 * inside this one is heavy on a phone, and iOS does not scroll a framed page reliably. The
 * poster (the sealed envelope) is the first paint. The video plays only while the phone is on
 * screen, and never for visitors who prefer reduced motion.
 */
export function PhonePreview({
  video,
  poster,
  label,
}: {
  readonly video: string;
  readonly poster: string;
  readonly label: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const play = useSyncExternalStore(noSubscription, motionAllowed, () => false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!play || !element) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        // Autoplay can still be refused (Low Power Mode on iPhone): then the poster stays.
        element.play().catch(() => undefined);
      } else {
        element.pause();
      }
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [play]);

  return (
    <div className={styles['phone']}>
      <span className={styles['phoneButtons']} aria-hidden="true" />
      <div className={styles['phoneScreen']}>
        <Image
          src={poster}
          alt={label}
          fill
          loading="eager"
          fetchPriority="high"
          sizes="(min-width: 64rem) 300px, 260px"
          className={styles['phonePoster']}
        />
        {play && (
          <video
            ref={ref}
            className={styles['phoneVideo']}
            src={video}
            muted
            loop
            playsInline
            preload="metadata"
            data-ready={ready || undefined}
            onPlaying={() => {
              setReady(true);
            }}
            aria-hidden="true"
            tabIndex={-1}
            disablePictureInPicture
            disableRemotePlayback
          />
        )}
        {/* The phone itself: status bar and Dynamic Island, drawn over the screen. */}
        <StatusBar />
      </div>
    </div>
  );
}
