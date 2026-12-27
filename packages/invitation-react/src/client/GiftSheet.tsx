'use client';

import type {
  GiftBudget,
  GiftIdea,
  GiftLists,
  GiftRecipient,
  GiftRefusal,
  GiftResponse,
} from '@everlune/invitation-core';
import { useEffect, useId, useRef, useState } from 'react';
import type { GiftSheetLabels } from './gift-sheet-labels';
import styles from './GiftSheet.module.css';
import { SheetDialog } from './SheetDialog';
import sheetStyles from './SheetDialog.module.css';

/*
 * Mirrors of the choices and limits in invitation-core (schemas/gifts.ts), kept here so the
 * guest's download stays free of the schema library; a unit test keeps the two in step.
 */
export const GIFT_SHEET_CHOICES = {
  recipients: ['partner1', 'partner2', 'both'],
  budgets: ['small', 'medium', 'special'],
  seen: 20,
} as const;

/** Ideas shown at a time, from a list written ahead. */
const SHOWN = 5;

/** The AI answers in about five seconds: long after that, say so instead of waiting forever. */
const TIMEOUT_MS = 35_000;

export interface GiftNames {
  readonly partner1: string;
  readonly partner2: string;
}

interface GiftSheetProps {
  readonly endpoint: string;
  /** The ideas written ahead, already on their way when the sheet opens. */
  readonly lists: Promise<GiftLists>;
  readonly labels: GiftSheetLabels;
  readonly names: GiftNames;
  readonly host: HTMLElement;
  readonly onClose: () => void;
}

const searchUrl = (name: string) =>
  `https://www.google.com/search?${new URLSearchParams({ q: name }).toString()}`;

/** Asks who the gift is for and how big it should be, then shows a short list of ideas. */
export function GiftSheet({ endpoint, lists, labels, names, host, onClose }: GiftSheetProps) {
  const id = useId();
  const [recipient, setRecipient] = useState<GiftRecipient>('both');
  const [budget, setBudget] = useState<GiftBudget>('medium');
  const [ideas, setIdeas] = useState<readonly GiftIdea[]>([]);
  /** Where the newest round starts: each one joins the ideas already shown. */
  const [newest, setNewest] = useState(0);
  /** Every idea written ahead for these answers has been shown. */
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<GiftRefusal | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const newestIdea = useRef<HTMLHeadingElement>(null);

  // New ideas: move there, so they are read out and in view on a phone.
  useEffect(() => {
    if (ideas.length === 0) return;
    const target = newest === 0 ? heading.current : newestIdea.current;
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'start' });
  }, [ideas, newest]);

  const startOver = () => {
    setIdeas([]);
    setNewest(0);
    setFinished(false);
    setProblem(null);
  };

  const show = (more: readonly GiftIdea[]) => {
    setNewest(ideas.length);
    setIdeas([...ideas, ...more]);
  };

  const suggest = async () => {
    // Every idea shown for these answers, so a round never repeats one.
    const seen = ideas.map((idea) => idea.name);
    setBusy(true);
    setProblem(null);
    const written = (await lists)[recipient]?.[budget];
    if (written) {
      const left = written.filter((idea) => !seen.includes(idea.name));
      setBusy(false);
      show(left.slice(0, SHOWN));
      setFinished(left.length <= SHOWN);
      return;
    }
    let result: GiftResponse;
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipient,
          budget,
          seen: seen.slice(-GIFT_SHEET_CHOICES.seen),
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      result = (await response.json()) as GiftResponse;
    } catch {
      result = { ok: false, error: 'unavailable' };
    }
    setBusy(false);
    if (!result.ok) {
      setProblem(result.error);
      return;
    }
    show(result.ideas.filter((idea) => !seen.includes(idea.name)));
  };

  const recipients: Record<GiftRecipient, string> = { ...names, both: labels.both };
  const problems: Record<GiftRefusal, string> = {
    invalid: labels.errorInvalid,
    unavailable: labels.errorUnavailable,
    busy: labels.errorBusy,
  };

  return (
    <SheetDialog host={host} titleId={`${id}-title`} closeLabel={labels.close} onClose={onClose}>
      <form
        className={sheetStyles['form']}
        onSubmit={(event) => {
          event.preventDefault();
          void suggest();
        }}
      >
        <header className={sheetStyles['head']}>
          <h2 id={`${id}-title`} className={sheetStyles['title']}>
            {labels.title}
          </h2>
          <p className={styles['lead']}>{labels.lead}</p>
        </header>
        {/* Answers stay put while a list for them is on its way. */}
        <fieldset className={styles['question']} disabled={busy}>
          <legend>{labels.who}</legend>
          <div className={styles['options']}>
            {GIFT_SHEET_CHOICES.recipients.map((value) => (
              <label key={value} className={styles['option']}>
                <input
                  type="radio"
                  name="recipient"
                  className={sheetStyles['hidden']}
                  checked={recipient === value}
                  onChange={() => {
                    setRecipient(value);
                    startOver();
                  }}
                />
                <bdi>{recipients[value]}</bdi>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className={styles['question']} disabled={busy}>
          <legend>{labels.budget}</legend>
          <div className={styles['options']}>
            {GIFT_SHEET_CHOICES.budgets.map((value) => (
              <label key={value} className={styles['option']}>
                <input
                  type="radio"
                  name="budget"
                  className={sheetStyles['hidden']}
                  checked={budget === value}
                  onChange={() => {
                    setBudget(value);
                    startOver();
                  }}
                />
                {labels[value]}
              </label>
            ))}
          </div>
        </fieldset>

        {ideas.length > 0 && (
          <section aria-labelledby={`${id}-ideas`}>
            <h3 id={`${id}-ideas`} ref={heading} tabIndex={-1} className={styles['ideasTitle']}>
              {labels.ideas}
            </h3>
            <ul className={styles['list']}>
              {ideas.map((idea, index) => (
                <li key={idea.name}>
                  <h4 dir="auto" ref={index === newest ? newestIdea : undefined} tabIndex={-1}>
                    {idea.name}
                  </h4>
                  <p dir="auto">{idea.reason}</p>
                  <a href={searchUrl(idea.name)} target="_blank" rel="noopener noreferrer">
                    {labels.find}
                    <span className={sheetStyles['hidden']}>: {idea.name}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className={sheetStyles['problem']} role="alert">
          {problem ? problems[problem] : ''}
        </p>
        {finished ? (
          <>
            <p className={styles['finished']}>{labels.finished}</p>
            <button type="button" className={sheetStyles['primary']} onClick={onClose}>
              {labels.done}
            </button>
          </>
        ) : (
          <button
            type="submit"
            className={sheetStyles['primary']}
            disabled={busy}
            aria-busy={busy || undefined}
          >
            {busy ? labels.thinking : ideas.length > 0 ? labels.more : labels.submit}
          </button>
        )}
        {ideas.length > 0 && <p className={styles['note']}>{labels.note}</p>}
      </form>
    </SheetDialog>
  );
}
