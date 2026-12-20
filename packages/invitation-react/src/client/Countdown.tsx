'use client';

import { useEffect, useState } from 'react';
import { countdownPhase, nextTickDelay, remainingTime, type Remaining } from './countdown-math';

export interface CountdownLabels {
  readonly label: string;
  readonly days: string;
  readonly hours: string;
  readonly minutes: string;
  readonly seconds: string;
  readonly today: string;
  readonly passed: string;
}

export interface CountdownClassNames {
  readonly root?: string | undefined;
  readonly unit?: string | undefined;
  readonly value?: string | undefined;
  readonly label?: string | undefined;
  readonly message?: string | undefined;
}

export interface CountdownProps {
  readonly targetEpochMs: number;
  readonly intlLocale: string;
  readonly showSeconds: boolean;
  readonly labels: CountdownLabels;
  readonly classNames?: CountdownClassNames | undefined;
}

const PLACEHOLDER = '–';

/**
 * Client island: the only component of an invitation that hydrates.
 *
 * Hydration-safe and progressive: the server (and the first client render) output
 * placeholders with fixed labels — no clock reads, no ICU-dependent strings — so markup
 * always matches and layout never shifts. Real values appear after mount. Ticks are aligned
 * to unit boundaries and pause while the page is hidden.
 */
export function Countdown({
  targetEpochMs,
  intlLocale,
  showSeconds,
  labels,
  classNames = {},
}: CountdownProps) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (current < targetEpochMs) {
        timer = setTimeout(tick, nextTickDelay(targetEpochMs, current, showSeconds) + 20);
      }
    };
    const onVisibility = () => {
      clearTimeout(timer);
      if (document.visibilityState === 'visible') tick();
    };
    tick();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [targetEpochMs, showSeconds]);

  const phase = now === null ? 'upcoming' : countdownPhase(targetEpochMs, now);
  if (phase !== 'upcoming') {
    return (
      <p className={classNames.message} role="status">
        {phase === 'today' ? labels.today : labels.passed}
      </p>
    );
  }

  const remaining: Remaining | null = now === null ? null : remainingTime(targetEpochMs, now);
  const format = new Intl.NumberFormat(intlLocale);
  const units: [keyof Remaining, string][] = [
    ['days', labels.days],
    ['hours', labels.hours],
    ['minutes', labels.minutes],
    ...(showSeconds ? ([['seconds', labels.seconds]] as [keyof Remaining, string][]) : []),
  ];

  return (
    <div className={classNames.root} role="timer" aria-label={labels.label}>
      {units.map(([unit, label]) => (
        <div key={unit} className={classNames.unit}>
          <span className={classNames.value}>
            {remaining ? format.format(remaining[unit]) : PLACEHOLDER}
          </span>
          <span className={classNames.label}>{label}</span>
        </div>
      ))}
    </div>
  );
}
