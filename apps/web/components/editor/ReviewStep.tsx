'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  checkSlugAction,
  type PortraitResult,
  publishAction,
  suggestSlugAction,
} from '@/app/(site)/create/actions';
import { currentPortrait } from '@/lib/editor/draft';
import { type StepId, STEPS } from '@/lib/editor/steps';
import { slugFromNames } from '@/lib/editor/slug';
import { coupleNames, displayNameOf } from '@/lib/editor/to-invitation';
import { errorsByStep, localDate } from '@/lib/editor/validate';
import { templateInfo } from '@/lib/showcase-templates';
import { AlertIcon, CheckIcon } from '../icons';
import { Card } from './fields';
import { photoUrl } from './photos';
import { fieldId, useEditor } from './state';
import styles from './Editor.module.css';

interface ReviewProps {
  readonly email: string;
  readonly publishedSlug: string | null;
  readonly goTo: (step: StepId, field?: string) => void;
}

const noSubscribe = () => () => undefined;

type SlugState =
  | { readonly kind: 'idle' }
  | { readonly kind: 'checking' }
  | { readonly kind: 'ok' }
  | { readonly kind: 'error'; readonly message: string };

export function ReviewStep({ email, publishedSlug, goTo }: ReviewProps) {
  const { id, draft, errors, revealAll, flush, replace } = useEditor();
  // A link from the names straight away, so the field is never blank while the server finds a
  // free one (slow networks, a sleeping phone): the server's suggestion replaces it unless the
  // couple has started typing their own.
  const [slug, setSlug] = useState(
    () => publishedSlug ?? slugFromNames([displayNameOf(draft.bride), displayNameOf(draft.groom)]),
  );
  const typed = useRef(false);
  const [slugState, setSlugState] = useState<SlugState>({ kind: 'idle' });
  const [publishing, setPublishing] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [live, setLive] = useState<string | null>(null);
  const [portrait, setPortrait] = useState<PortraitResult | null>(null);
  // Publishing also paints the couple as children when both photos and consent are in and
  // there is no portrait yet for these photos: that takes a while, so it gets its own screen.
  const willPaint = Boolean(
    draft.childhood.bride &&
    draft.childhood.groom &&
    draft.childhood.consent &&
    !currentPortrait(draft),
  );
  const [painting, setPainting] = useState(false);
  const origin = useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => '',
  );
  const checklist = useRef<HTMLDivElement>(null);
  const grouped = errorsByStep(errors);

  // Suggest a link from the couple's names the first time the step opens.
  useEffect(() => {
    if (publishedSlug) return;
    let cancelled = false;
    const suggest = async () => {
      await flush();
      const result = await suggestSlugAction(id);
      if (cancelled || typed.current) return;
      if (result.ok) {
        setSlug(result.slug);
        setSlugState({ kind: 'ok' });
      } else {
        setSlugState({ kind: 'checking' });
      }
    };
    // No answer (offline, a dropped request): check the link from the names instead.
    suggest().catch(() => {
      if (!cancelled && !typed.current) setSlugState({ kind: 'checking' });
    });
    return () => {
      cancelled = true;
    };
  }, [id, publishedSlug, flush]);

  // Check availability as they type.
  const onSlugChange = (value: string) => {
    const next = value
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-{2,}/g, '-');
    typed.current = true;
    setSlug(next);
    setSlugState({ kind: 'checking' });
  };
  useEffect(() => {
    if (publishedSlug || slugState.kind !== 'checking') return;
    let stale = false;
    const timer = setTimeout(() => {
      checkSlugAction(id, slug.replace(/^-|-$/g, ''))
        .then((result) => {
          if (stale) return;
          setSlugState(result.ok ? { kind: 'ok' } : { kind: 'error', message: result.message });
        })
        // Offline for a moment: publishing checks the link again, so do not hold it back.
        .catch(() => {
          if (!stale) setSlugState({ kind: 'idle' });
        });
    }, 400);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [id, slug, slugState.kind, publishedSlug]);

  const publish = async () => {
    setProblem(null);
    revealAll();
    if (Object.keys(errors).length > 0) {
      checklist.current?.focus();
      checklist.current?.scrollIntoView({ block: 'start' });
      return;
    }
    setPublishing(true);
    setPainting(willPaint);
    try {
      if (!(await flush())) {
        setProblem('We could not save your latest changes. Check your connection and try again.');
        return;
      }
      const result = await publishAction(id, slug.replace(/^-|-$/g, ''), localDate());
      if (result.ok) {
        const outcome = result.portrait;
        if (outcome.status === 'ready') {
          replace((next) => {
            next.childhood.portrait = outcome.portrait;
          });
        }
        setPortrait(outcome);
        setLive(result.url);
        return;
      }
      if (result.reason === 'slug') setSlugState({ kind: 'error', message: result.message });
      else if (result.reason === 'invalid')
        setProblem('A few details still need attention. See the list above.');
      else setProblem(result.message);
    } catch {
      setProblem('Something went wrong. Check your connection and try again.');
    } finally {
      setPublishing(false);
      setPainting(false);
    }
  };

  if (painting) return <Creating names={coupleNames(draft)} />;

  if (live) {
    return (
      <Published
        url={`${origin}${live}`}
        names={coupleNames(draft)}
        guestsHref={draft.rsvp.method === 'form' ? `/account/guests/${id}` : null}
        portrait={portrait}
        retrying={publishing}
        onRetry={() => void publish()}
        onKeepEditing={() => {
          setLive(null);
        }}
      />
    );
  }

  const recommendations: { step: StepId; text: string; done: boolean }[] = [
    { step: 'photos', text: 'An opening photo of you two', done: Boolean(draft.hero.photo) },
    {
      step: 'photos',
      text: 'A portrait of each of you',
      done: Boolean(draft.couple.bridePhoto && draft.couple.groomPhoto),
    },
    { step: 'story', text: 'Your story', done: draft.story.paragraphs.some((p) => p.trim()) },
    { step: 'details', text: 'A gallery of favourite photos', done: draft.gallery.length > 0 },
  ];

  return (
    <>
      <Card title="Checklist">
        <div ref={checklist} tabIndex={-1} className={styles['checklist']} aria-live="polite">
          {STEPS.filter((step) => step.id !== 'review').map((step) => {
            const fields = grouped[step.id] ?? [];
            return (
              <div
                key={step.id}
                className={styles['checkItem']}
                data-state={fields.length > 0 ? 'issues' : 'ok'}
              >
                <span className={styles['checkIcon']} aria-hidden="true">
                  {fields.length > 0 ? <AlertIcon /> : <CheckIcon />}
                </span>
                <span className={styles['checkText']}>
                  <span className={styles['checkTitle']}>{step.title}</span>
                  {step.id === 'look' && (
                    <span className={styles['checkDetail']}>
                      {templateInfo(draft.template).name}, {draft.mood}
                    </span>
                  )}
                  {fields.length > 0 && (
                    <span className={styles['checkDetail']}>
                      {fields.length === 1
                        ? errors[fields[0] ?? '']
                        : `${fields.length} things to fix`}
                    </span>
                  )}
                </span>
                {fields.length > 0 && (
                  <button
                    type="button"
                    className={styles['textButton']}
                    onClick={() => {
                      goTo(step.id, fields[0]);
                    }}
                  >
                    Fix
                  </button>
                )}
              </div>
            );
          })}
        </div>
        {recommendations.some((r) => !r.done) && (
          <div className={styles['suggestions']}>
            <p className={styles['hint']}>Optional, but guests love them:</p>
            <ul>
              {recommendations
                .filter((r) => !r.done)
                .map((r) => (
                  <li key={r.text}>
                    <button
                      type="button"
                      className={styles['textButton']}
                      onClick={() => {
                        goTo(r.step);
                      }}
                    >
                      {r.text}
                    </button>
                  </li>
                ))}
            </ul>
          </div>
        )}
      </Card>

      <Card
        title="Your link"
        description={
          publishedSlug
            ? 'Your invitation lives here. The link stays the same when you update it.'
            : 'Guests open your invitation here. Choose it carefully: it cannot change after publishing.'
        }
      >
        {publishedSlug ? (
          <p className={styles['linkFixed']}>
            <span>{origin.replace(/^https?:\/\//, '')}/i/</span>
            <strong>{publishedSlug}</strong>
          </p>
        ) : (
          <div
            className={styles['field']}
            data-invalid={slugState.kind === 'error' ? '' : undefined}
          >
            <label className={styles['label']} htmlFor={fieldId('slug')}>
              Invitation link
            </label>
            <div className={styles['slugInput']}>
              <span aria-hidden="true">{origin.replace(/^https?:\/\//, '')}/i/</span>
              <input
                id={fieldId('slug')}
                className={styles['input']}
                value={slug}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                maxLength={48}
                aria-describedby={`${fieldId('slug')}-status`}
                aria-invalid={slugState.kind === 'error' || undefined}
                onChange={(event) => {
                  onSlugChange(event.target.value);
                }}
              />
            </div>
            <p className={styles['linkPreview']} aria-hidden="true">
              {origin.replace(/^https?:\/\//, '')}/i/<strong>{slug || '…'}</strong>
            </p>
            <p
              id={`${fieldId('slug')}-status`}
              className={slugState.kind === 'error' ? styles['error'] : styles['hint']}
              aria-live="polite"
            >
              {slugState.kind === 'checking' && 'Checking…'}
              {slugState.kind === 'ok' && slug && 'This link is available.'}
              {slugState.kind === 'error' && slugState.message}
            </p>
          </div>
        )}
      </Card>

      <div className={styles['publishBar']}>
        <p className={styles['hint']}>Signed in as {email}</p>
        {problem && (
          <p className={styles['error']} role="alert">
            {problem}
          </p>
        )}
        <button
          type="button"
          className={`${styles['primary']} ${styles['publish']}`}
          disabled={
            publishing || slugState.kind === 'checking' || slugState.kind === 'error' || !slug
          }
          onClick={() => void publish()}
        >
          {publishing ? 'Publishing…' : publishedSlug ? 'Update invitation' : 'Publish invitation'}
        </button>
      </div>
    </>
  );
}

const PAINTING_STAGES = [
  'Saving your details',
  'Painting the two of you as children',
  'Adding it to your story',
] as const;

/** Shown while publishing creates the childhood portrait (usually 15–40 seconds). */
function Creating({ names }: { names: string }) {
  const [stage, setStage] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
    const timers = [
      setTimeout(() => {
        setStage(1);
      }, 1200),
      setTimeout(() => {
        setStage(2);
      }, 30_000),
    ];
    return () => {
      timers.forEach(clearTimeout);
    };
  }, []);
  return (
    <section className={styles['creating']} aria-labelledby="creating-title" aria-busy="true">
      <div className={styles['creatingMoon']} aria-hidden="true" />
      <h2 id="creating-title" ref={heading} tabIndex={-1} className={styles['publishedTitle']}>
        Creating your invitation
      </h2>
      <p className={styles['lead']}>
        {names ? `${names}, we` : 'We'} are painting the two of you as children from your childhood
        photos. This usually takes under a minute; please keep this page open.
      </p>
      <ol className={styles['stages']}>
        {PAINTING_STAGES.map((text, index) => (
          <li
            key={text}
            data-state={index < stage ? 'done' : index === stage ? 'active' : 'waiting'}
            aria-current={index === stage ? 'step' : undefined}
          >
            <span className={styles['stageIcon']} aria-hidden="true">
              {index < stage && <CheckIcon />}
            </span>
            {text}
          </li>
        ))}
      </ol>
      <div className={styles['creatingBar']} aria-hidden="true" />
      <p className={styles['visuallyHidden']} aria-live="polite">
        {PAINTING_STAGES[stage]}
      </p>
    </section>
  );
}

function Published({
  url,
  names,
  guestsHref,
  portrait,
  retrying,
  onRetry,
  onKeepEditing,
}: {
  url: string;
  names: string;
  /** The couple's guest list, when guests reply in the invitation. */
  guestsHref: string | null;
  portrait: PortraitResult | null;
  retrying: boolean;
  onRetry: () => void;
  onKeepEditing: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    heading.current?.focus({ preventScroll: true });
  }, []);
  const message = `${names ? `${names} are getting married! ` : ''}Here is our invitation: ${url}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      window.prompt('Copy your invitation link', url);
    }
  };
  const canShare = typeof navigator !== 'undefined' && 'share' in navigator;
  return (
    <section className={styles['published']} aria-labelledby="published-title">
      <div className={styles['moon']} aria-hidden="true" />
      <h2 id="published-title" ref={heading} tabIndex={-1} className={styles['publishedTitle']}>
        Your invitation is live
      </h2>
      <p className={styles['lead']}>
        Share it with your guests. Every change you publish appears at the same link.
      </p>
      <div className={styles['linkBox']}>
        <a href={url} target="_blank" rel="noreferrer" className={styles['linkText']}>
          {url.replace(/^https?:\/\//, '')}
        </a>
        <button type="button" className={styles['secondary']} onClick={() => void copy()}>
          {copied ? 'Copied' : 'Copy link'}
        </button>
      </div>
      <p className={styles['visuallyHidden']} aria-live="polite">
        {copied ? 'Link copied' : ''}
      </p>
      <div className={styles['shareRow']}>
        <a
          className={styles['primary']}
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
        >
          Share on WhatsApp
        </a>
        {canShare && (
          <button
            type="button"
            className={styles['secondary']}
            onClick={() =>
              void navigator
                .share({ title: 'Our wedding invitation', text: message, url })
                .catch(() => undefined)
            }
          >
            More ways to share
          </button>
        )}
        <a className={styles['secondary']} href={url} target="_blank" rel="noreferrer">
          Open invitation
        </a>
      </div>
      {guestsHref && (
        <a className={styles['guestsLink']} href={guestsHref}>
          <span className={styles['guestsLinkText']}>
            <strong>Your guest list</strong>
            <span>See who is coming as replies arrive</span>
          </span>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </a>
      )}
      {portrait?.status === 'ready' && (
        <figure className={styles['portraitResult']}>
          {/* eslint-disable-next-line @next/next/no-img-element -- uploaded media, sized by the record */}
          <img
            src={photoUrl(portrait.portrait)}
            width={portrait.portrait.width}
            height={portrait.portrait.height}
            alt={names ? `${names} as children` : 'The two of you as children'}
          />
          <figcaption>The two of you as children: it opens your story.</figcaption>
        </figure>
      )}
      {portrait?.status === 'failed' && (
        <div className={styles['portraitFailed']} role="status">
          <p>
            Your invitation is live, but the portrait of you two as children is missing:{' '}
            {portrait.message}
          </p>
          <button
            type="button"
            className={styles['secondary']}
            disabled={retrying}
            onClick={onRetry}
          >
            {retrying ? 'Trying again…' : 'Try again'}
          </button>
        </div>
      )}
      <button type="button" className={styles['textButton']} onClick={onKeepEditing}>
        Keep editing
      </button>
    </section>
  );
}
