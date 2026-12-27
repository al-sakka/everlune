'use client';

import type { RsvpFormAction, RsvpResponse } from '@everlune/invitation-core';
import { type SyntheticEvent, useId, useRef, useState, useEffect } from 'react';
import styles from './RsvpSheet.module.css';
import {
  fill,
  PHONE_PATTERN,
  RSVP_FORM_LIMITS,
  storageKey,
  type StoredReply,
  writeStored,
} from './rsvp-reply-store';
import type { RsvpSheetLabels } from './rsvp-sheet-labels';
import { SheetDialog } from './SheetDialog';
import sheetStyles from './SheetDialog.module.css';

type View = 'form' | 'sending' | 'done' | 'replied';
type Problem = 'choice' | 'name' | 'phone' | 'send' | 'closed' | 'busy';

/** The guest's name from a personal link (`?to=…`), as the envelope greets them. */
const nameFromLink = (): string => {
  try {
    const params = new URLSearchParams(location.search);
    return (params.get('to') ?? params.get('guest') ?? '').trim().slice(0, RSVP_FORM_LIMITS.name);
  } catch {
    return '';
  }
};

/** A demo token for examples and previews, where nothing is sent. */
const demoToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(18)), (byte) => (byte % 36).toString(36)).join(
    '',
  );

interface RsvpSheetProps {
  readonly action: RsvpFormAction;
  readonly labels: RsvpSheetLabels;
  readonly deadline: string | undefined;
  readonly stored: StoredReply | null;
  readonly host: HTMLElement;
  readonly onClose: () => void;
}

/** The reply form, in the sheet the invitation's reply button opens (see RsvpForm). */
export function RsvpSheet({ action, labels, deadline, stored, host, onClose }: RsvpSheetProps) {
  const id = useId();
  const choiceInput = useRef<HTMLInputElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const phoneInput = useRef<HTMLInputElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState<View>(stored ? 'replied' : 'form');
  const [attending, setAttending] = useState<boolean | null>(stored?.attending ?? null);
  const [name, setName] = useState(stored?.name ?? nameFromLink());
  const [guests, setGuests] = useState(Math.max(1, stored?.guests ?? 1));
  const [phone, setPhone] = useState(stored?.phone ?? '');
  const [note, setNote] = useState(stored?.note ?? '');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [demo, setDemo] = useState(false);
  const max = action.maxGuests;

  const problemText: Record<Problem, string> = {
    choice: labels.errorChoice,
    name: labels.errorName,
    phone: labels.errorPhone,
    send: labels.errorSend,
    closed: labels.errorClosed,
    busy: labels.errorBusy,
  };

  const submit = async (event: SyntheticEvent<HTMLFormElement, SubmitEvent>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const trimmed = name.trim();
    if (attending === null) {
      choiceInput.current?.focus();
      setProblem('choice');
      return;
    }
    if (!trimmed) {
      nameInput.current?.focus();
      setProblem('name');
      return;
    }
    if (phone.trim() && !PHONE_PATTERN.test(phone.trim())) {
      phoneInput.current?.focus();
      setProblem('phone');
      return;
    }
    setProblem(null);
    setView('sending');
    const reply = {
      attending,
      name: trimmed,
      guests: attending ? Math.min(Math.max(guests, 1), max) : 0,
      phone: phone.trim(),
      note: note.trim(),
    };
    const website = (form.elements.namedItem('website') as HTMLInputElement | null)?.value ?? '';
    let result: RsvpResponse;
    if (action.endpoint) {
      try {
        const response = await fetch(action.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...reply, ...(stored ? { token: stored.token } : {}), website }),
        });
        result = (await response.json()) as RsvpResponse;
      } catch {
        result = { ok: false, error: 'unavailable' };
      }
    } else {
      await new Promise((resolve) => setTimeout(resolve, 700));
      result = { ok: true, token: stored?.token ?? demoToken(), demo: true };
    }
    if (!result.ok) {
      setView('form');
      setProblem(result.error === 'closed' ? 'closed' : result.error === 'busy' ? 'busy' : 'send');
      return;
    }
    const saved: StoredReply = { ...reply, token: result.token };
    setDemo(result.demo === true);
    writeStored(storageKey(action), saved);
    setView('done');
  };

  const shown = view === 'done' || view === 'replied' ? stored : null;
  const titleId = `${id}-title`;

  // The form and the thank-you replace each other: move to the new one's heading, as the button
  // that was pressed has gone.
  const replied = shown !== null;
  const wasReplied = useRef(replied);
  useEffect(() => {
    if (wasReplied.current === replied) return;
    wasReplied.current = replied;
    heading.current?.focus();
  }, [replied]);

  return (
    <SheetDialog host={host} titleId={titleId} closeLabel={labels.close} onClose={onClose}>
      {shown ? (
        <div className={styles['result']} role="status">
          <span className={styles['seal']} data-attending={shown.attending || undefined}>
            <svg viewBox="0 0 52 52" aria-hidden="true" focusable="false">
              <circle cx="26" cy="26" r="24" />
              {shown.attending ? <path d="M15 27l7 7 15-16" /> : <path d="M18 26h16" />}
            </svg>
          </span>
          <h2 id={titleId} ref={heading} tabIndex={-1} className={styles['resultTitle']}>
            {fill(shown.attending ? labels.thanksYes : labels.thanksNo, { name: shown.name })}
          </h2>
          <p className={styles['resultText']}>
            {shown.attending
              ? shown.guests === 1
                ? labels.savedOne
                : fill(labels.savedMany, { count: shown.guests })
              : labels.savedNo}
          </p>
          {demo && <p className={styles['demo']}>{labels.demo}</p>}
          <div className={styles['actions']}>
            <button type="button" className={sheetStyles['primary']} onClick={onClose}>
              {labels.done}
            </button>
            <button
              type="button"
              className={styles['link']}
              onClick={() => {
                setView('form');
              }}
            >
              {labels.change}
            </button>
          </div>
        </div>
      ) : (
        <form className={sheetStyles['form']} noValidate onSubmit={(event) => void submit(event)}>
          <header className={sheetStyles['head']}>
            <h2 id={titleId} ref={heading} tabIndex={-1} className={sheetStyles['title']}>
              {labels.title}
            </h2>
            {deadline && <p className={styles['deadline']}>{deadline}</p>}
          </header>

          <fieldset className={styles['choices']} aria-describedby={`${id}-problem`}>
            <legend className={styles['hidden']}>{labels.choice}</legend>
            {([true, false] as const).map((value) => (
              <label
                key={String(value)}
                className={styles['choice']}
                data-checked={attending === value || undefined}
              >
                <input
                  ref={value ? choiceInput : undefined}
                  type="radio"
                  name="attending"
                  className={styles['hidden']}
                  checked={attending === value}
                  onChange={() => {
                    setAttending(value);
                    if (problem === 'choice') setProblem(null);
                  }}
                />
                <span className={styles['choiceIcon']} aria-hidden="true">
                  <svg viewBox="0 0 24 24" focusable="false">
                    {value ? (
                      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />
                    ) : (
                      <path d="M7 12h10" />
                    )}
                  </svg>
                </span>
                <span className={styles['choiceText']}>
                  {value ? labels.accept : labels.decline}
                </span>
              </label>
            ))}
          </fieldset>

          <div className={styles['field']}>
            <label className={styles['label']} htmlFor={`${id}-name`}>
              {labels.name}
            </label>
            <input
              ref={nameInput}
              id={`${id}-name`}
              className={styles['input']}
              value={name}
              maxLength={RSVP_FORM_LIMITS.name}
              autoComplete="name"
              autoCapitalize="words"
              enterKeyHint="next"
              placeholder={labels.namePlaceholder}
              aria-required="true"
              aria-invalid={problem === 'name' || undefined}
              aria-describedby={problem === 'name' ? `${id}-problem` : undefined}
              onChange={(event) => {
                setName(event.target.value);
                if (problem === 'name') setProblem(null);
              }}
            />
          </div>

          {attending && (
            <div className={styles['field']}>
              <span className={styles['label']} id={`${id}-guests`}>
                {labels.guests}
              </span>
              <div className={styles['stepper']} role="group" aria-labelledby={`${id}-guests`}>
                <button
                  type="button"
                  className={styles['step']}
                  aria-label={labels.fewer}
                  disabled={guests <= 1}
                  onClick={() => {
                    setGuests((count) => Math.max(1, count - 1));
                  }}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d="M6 12h12" />
                  </svg>
                </button>
                <output className={styles['count']} aria-live="polite">
                  {Math.min(guests, max)}
                </output>
                <button
                  type="button"
                  className={styles['step']}
                  aria-label={labels.more}
                  disabled={guests >= max}
                  onClick={() => {
                    setGuests((count) => Math.min(max, count + 1));
                  }}
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d="M6 12h12M12 6v12" />
                  </svg>
                </button>
                <span className={styles['stepHint']}>{fill(labels.guestsHint, { max })}</span>
              </div>
            </div>
          )}

          <div className={styles['field']}>
            <label className={styles['label']} htmlFor={`${id}-phone`}>
              {labels.phone} <span className={styles['optional']}>{labels.optional}</span>
            </label>
            <input
              ref={phoneInput}
              id={`${id}-phone`}
              className={styles['input']}
              type="tel"
              inputMode="tel"
              dir="ltr"
              value={phone}
              maxLength={RSVP_FORM_LIMITS.phone}
              autoComplete="tel"
              enterKeyHint="next"
              aria-invalid={problem === 'phone' || undefined}
              aria-describedby={problem === 'phone' ? `${id}-problem` : undefined}
              onChange={(event) => {
                setPhone(event.target.value);
                if (problem === 'phone') setProblem(null);
              }}
            />
          </div>

          <div className={styles['field']}>
            <label className={styles['label']} htmlFor={`${id}-note`}>
              {labels.note} <span className={styles['optional']}>{labels.optional}</span>
            </label>
            <textarea
              id={`${id}-note`}
              className={styles['input']}
              rows={2}
              value={note}
              maxLength={RSVP_FORM_LIMITS.note}
              dir="auto"
              onChange={(event) => {
                setNote(event.target.value);
              }}
            />
          </div>

          {/* Honeypot: hidden from people and assistive technology, filled by bots. */}
          <input
            name="website"
            className={styles['trap']}
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
          />

          <p id={`${id}-problem`} className={sheetStyles['problem']} role="alert">
            {problem ? problemText[problem] : ''}
          </p>

          <button
            type="submit"
            className={sheetStyles['primary']}
            disabled={view === 'sending'}
            aria-busy={view === 'sending' || undefined}
          >
            {view === 'sending' ? labels.sending : stored ? labels.update : labels.submit}
          </button>
          <p className={styles['privacy']}>{labels.privacy}</p>
        </form>
      )}
    </SheetDialog>
  );
}
