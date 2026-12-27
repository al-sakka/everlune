'use client';

import Link from 'next/link';
import { type JSX, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Draft } from '@/lib/editor/draft';
import { STEPS, type StepId, stepOfField } from '@/lib/editor/steps';
import { coupleNames } from '@/lib/editor/to-invitation';
import { AlertIcon, CheckIcon } from '../icons';
import { ReviewStep } from './ReviewStep';
import { EditorProvider, fieldId, type SaveStatus, useEditor } from './state';
import {
  CoupleStep,
  DayStep,
  DetailsStep,
  GiftsStep,
  LookStep,
  PhotosStep,
  RsvpStep,
  StoryStep,
} from './steps';
import styles from './Editor.module.css';

interface EditorProps {
  readonly id: string;
  readonly initial: Draft;
  readonly email: string;
  readonly publishedSlug: string | null;
}

export function Editor(props: EditorProps) {
  return (
    <EditorProvider id={props.id} initial={props.initial}>
      <EditorShell {...props} />
    </EditorProvider>
  );
}

const STEP_VIEWS: Record<Exclude<StepId, 'review'>, () => JSX.Element> = {
  couple: CoupleStep,
  day: DayStep,
  photos: PhotosStep,
  story: StoryStep,
  details: DetailsStep,
  rsvp: RsvpStep,
  gifts: GiftsStep,
  look: LookStep,
};

const isStep = (value: string): value is StepId => STEPS.some((step) => step.id === value);

/**
 * The current step, mirrored in the URL hash so Back/Forward and reloads keep the place.
 * Kept in a small store rather than read from the URL on every render: Next.js rewrites the
 * URL without its hash when a server action refreshes the page (after sign-in or publishing),
 * and that must not send the customer back to the first step.
 */
let currentStep: StepId | null = null;
const listeners = new Set<() => void>();
const fromHash = (): StepId | null => {
  const hash = window.location.hash.slice(1);
  return isStep(hash) ? hash : null;
};
const subscribeStep = (callback: () => void) => {
  const onHash = () => {
    const step = fromHash();
    if (step && step !== currentStep) {
      currentStep = step;
      listeners.forEach((listener) => {
        listener();
      });
    }
  };
  listeners.add(callback);
  window.addEventListener('hashchange', onHash);
  return () => {
    listeners.delete(callback);
    window.removeEventListener('hashchange', onHash);
  };
};
const readStep = (): StepId => (currentStep ??= fromHash() ?? 'couple');
const setStep = (step: StepId) => {
  currentStep = step;
  if (window.location.hash.slice(1) !== step) window.location.hash = step;
  listeners.forEach((listener) => {
    listener();
  });
};

function EditorShell({ email, publishedSlug }: EditorProps) {
  // A fresh editor starts from the URL's step (the store outlives client-side navigation).
  useState(() => {
    if (typeof window !== 'undefined') currentStep = fromHash() ?? 'couple';
    return null;
  });
  const { draft, errors, reveal, status } = useEditor();
  const step = useSyncExternalStore<StepId>(subscribeStep, readStep, () => 'couple');
  const [visited, setVisited] = useState<ReadonlySet<StepId>>(() => new Set(['couple']));
  const heading = useRef<HTMLHeadingElement>(null);
  const rail = useRef<HTMLElement>(null);
  const first = useRef(true);

  const index = STEPS.findIndex((s) => s.id === step);
  const current = STEPS[index] ?? STEPS[0];

  const goTo = useCallback((next: StepId, field?: string) => {
    setVisited((previous) => new Set([...previous, next]));
    setStep(next);
    requestAnimationFrame(() => {
      const target = field ? document.getElementById(fieldId(field)) : null;
      if (target) {
        target.scrollIntoView({ block: 'center' });
        target.focus({ preventScroll: true });
      }
    });
  }, []);

  // On a step change: back to the top, focus the step heading (screen readers announce it).
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  // Phones show the steps as a sideways strip: keep the current one in the middle of it.
  useEffect(() => {
    const strip = rail.current;
    const link = strip?.querySelector<HTMLElement>('[aria-current="step"]');
    if (!strip || !link) return;
    const from = strip.getBoundingClientRect();
    const to = link.getBoundingClientRect();
    strip.scrollBy({
      left: to.left + to.width / 2 - (from.left + from.width / 2),
      behavior: 'instant',
    });
  }, [step]);

  const stepFields = (id: StepId) =>
    Object.keys(errors).filter((field) => stepOfField(field) === id);

  const next = () => {
    const fields = stepFields(step);
    if (fields.length > 0) {
      reveal(fields);
      const target = document.getElementById(fieldId(fields[0] ?? ''));
      target?.scrollIntoView({ block: 'center' });
      target?.focus({ preventScroll: true });
      return;
    }
    const following = STEPS[index + 1];
    if (following) goTo(following.id);
  };
  const back = () => {
    const previous = STEPS[index - 1];
    if (previous) goTo(previous.id);
  };

  const names = coupleNames(draft);
  const View = step === 'review' ? null : STEP_VIEWS[step];

  return (
    <div className={styles['studio']}>
      <header className={styles['header']}>
        <Link href="/" className={styles['brand']} aria-label="Everlune home">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20">
            <path d="M15.5 3.5a8.5 8.5 0 1 0 5 15.4A9.5 9.5 0 0 1 15.5 3.5Z" fill="currentColor" />
          </svg>
          <span className={styles['brandText']}>Everlune</span>
        </Link>
        <span className={styles['headerTitle']}>{names || 'Your invitation'}</span>
        <SaveIndicator status={status} />
        <Link
          href="/account"
          className={`${styles['account']} ${styles['accountIcon']}`}
          title={email}
        >
          <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16">
            <circle cx="10" cy="7" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M3.5 17c1.2-3 3.6-4.5 6.5-4.5s5.3 1.5 6.5 4.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <span className={styles['accountLabel']}>My invitations</span>
        </Link>
      </header>

      <div className={styles['layout']}>
        <nav ref={rail} className={styles['rail']} aria-label="Steps">
          <ol>
            {STEPS.map((s, i) => {
              const issues = visited.has(s.id) && s.id !== step ? stepFields(s.id).length : 0;
              const done = visited.has(s.id) && s.id !== step && issues === 0 && s.id !== 'review';
              return (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    className={styles['railLink']}
                    aria-current={s.id === step ? 'step' : undefined}
                    data-state={issues > 0 ? 'issues' : done ? 'done' : undefined}
                    onClick={() => {
                      setVisited((previous) => new Set([...previous, s.id]));
                    }}
                  >
                    <span className={styles['railIndex']} aria-hidden="true">
                      {done ? <CheckIcon /> : issues > 0 ? <AlertIcon /> : i + 1}
                    </span>
                    <span className={styles['railLabel']}>{s.short}</span>
                    {issues > 0 && (
                      <span className={styles['visuallyHidden']}> (needs attention)</span>
                    )}
                    {done && <span className={styles['visuallyHidden']}> (done)</span>}
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>

        <main className={styles['main']}>
          <div className={styles['stepHead']}>
            <h1 ref={heading} tabIndex={-1} className={styles['stepTitle']}>
              {current.title}
            </h1>
            <p className={styles['stepDescription']}>
              <span className={styles['stepCount']}>
                Step {index + 1} of {STEPS.length}.
              </span>{' '}
              {current.description}
            </p>
          </div>

          <div className={styles['stepBody']} key={step}>
            {View ? (
              <View />
            ) : (
              <ReviewStep email={email} publishedSlug={publishedSlug} goTo={goTo} />
            )}
          </div>

          {step !== 'review' && (
            <div className={styles['stepNav']}>
              {index > 0 ? (
                <button type="button" className={styles['secondary']} onClick={back}>
                  Back
                </button>
              ) : (
                <span />
              )}
              <button type="button" className={styles['primary']} onClick={next}>
                {STEPS[index + 1]?.id === 'review' ? 'Review' : 'Continue'}
              </button>
            </div>
          )}
          {step === 'review' && (
            <div className={styles['stepNav']}>
              <button type="button" className={styles['secondary']} onClick={back}>
                Back
              </button>
              <span />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  const label = {
    saved: 'All changes saved',
    saving: 'Saving…',
    unsaved: 'Saving…',
    error: 'Not saved. Retrying when you edit',
  }[status];
  return (
    <span className={styles['save']} data-status={status} role="status" aria-live="polite">
      <span className={styles['saveDot']} aria-hidden="true" />
      <span className={styles['saveLabel']}>{label}</span>
    </span>
  );
}
