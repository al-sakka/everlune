'use client';

import { type JSX, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Draft } from '@/lib/editor/draft';
import type { NameRules } from '@/lib/editor/edit-rules';
import { STEPS, type StepId, stepOfField } from '@/lib/editor/steps';
import { useSay } from '@/components/language/LanguageProvider';
import { LanguageSwitch } from '@/components/language/LanguageSwitch';
import { coupleNames } from '@/lib/editor/to-invitation';
import { AccountMenu } from '../AccountMenu';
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
import { Brand } from '@/components/Brand';
import styles from './Editor.module.css';

interface EditorProps {
  readonly id: string;
  readonly initial: Draft;
  readonly email: string;
  readonly publishedSlug: string | null;
  /** Published while its childhood portrait was still to be painted. */
  readonly awaitsPortrait: boolean;
  /** Null when the invitation has no editing limits. */
  readonly nameRules: NameRules | null;
}

export function Editor(props: EditorProps) {
  return (
    <EditorProvider
      id={props.id}
      initial={props.initial}
      awaitsPortrait={props.awaitsPortrait}
      nameRules={props.nameRules}
    >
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
  const say = useSay();
  // A fresh editor starts from the URL's step (the store outlives client-side navigation).
  useState(() => {
    if (typeof window !== 'undefined') currentStep = fromHash() ?? 'couple';
    return null;
  });
  const { draft, errors, reveal, status, flush } = useEditor();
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
      <header className={styles['header']} data-glide="header">
        <Brand />
        <span className={styles['headerTitle']}>
          {names ? <bdi>{names}</bdi> : say({ en: 'Your invitation', ar: 'دعوتك' })}
        </span>
        <SaveIndicator status={status} />
        <LanguageSwitch glide />
        <AccountMenu email={email} before={flush} />
      </header>

      <div className={styles['layout']}>
        <nav
          ref={rail}
          className={styles['rail']}
          aria-label={say({ en: 'Steps', ar: 'الخطوات' })}
          data-glide="rail"
        >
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
                    <span className={styles['railLabel']}>{say(s.short)}</span>
                    {issues > 0 && (
                      <span className={styles['visuallyHidden']}>
                        {' '}
                        {say({ en: '(needs attention)', ar: '(يحتاج إلى مراجعة)' })}
                      </span>
                    )}
                    {done && (
                      <span className={styles['visuallyHidden']}>
                        {' '}
                        {say({ en: '(done)', ar: '(اكتمل)' })}
                      </span>
                    )}
                  </a>
                </li>
              );
            })}
          </ol>
        </nav>

        <main className={styles['main']}>
          <div className={styles['stepHead']}>
            <h1 ref={heading} tabIndex={-1} className={styles['stepTitle']}>
              {say(current.title)}
            </h1>
            <p className={styles['stepDescription']}>
              <span className={styles['stepCount']}>
                {say({
                  en: `Step ${String(index + 1)} of ${String(STEPS.length)}.`,
                  ar: `الخطوة ${String(index + 1)} من ${String(STEPS.length)}.`,
                })}
              </span>{' '}
              {say(current.description)}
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
                  {say({ en: 'Back', ar: 'رجوع' })}
                </button>
              ) : (
                <span />
              )}
              <button type="button" className={styles['primary']} onClick={next}>
                {STEPS[index + 1]?.id === 'review'
                  ? say({ en: 'Review', ar: 'مراجعة' })
                  : say({ en: 'Continue', ar: 'متابعة' })}
              </button>
            </div>
          )}
          {step === 'review' && (
            <div className={styles['stepNav']}>
              <button type="button" className={styles['secondary']} onClick={back}>
                {say({ en: 'Back', ar: 'رجوع' })}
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
  const say = useSay();
  const label = {
    saved: { en: 'All changes saved', ar: 'كل التغييرات محفوظة' },
    saving: { en: 'Saving…', ar: 'جارٍ الحفظ…' },
    unsaved: { en: 'Saving…', ar: 'جارٍ الحفظ…' },
    error: {
      en: 'Not saved. Retrying when you edit',
      ar: 'لم يُحفظ تعديلك الأخير بعد. سنحاول حفظه مع التعديل التالي.',
    },
  }[status];
  return (
    <span className={styles['save']} data-status={status} role="status" aria-live="polite">
      <span className={styles['saveDot']} aria-hidden="true" />
      <span className={styles['saveLabel']}>{say(label)}</span>
    </span>
  );
}
