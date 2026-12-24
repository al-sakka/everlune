'use client';

import type { RsvpFormAction, RsvpResponse } from '@everlune/invitation-core';
import {
  type SyntheticEvent,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { createPortal } from 'react-dom';
import type { RsvpLabels } from './labels';
import { loadRsvpSheetLabels, type RsvpSheetLabels } from './rsvp-sheet-labels';
import styles from './RsvpForm.module.css';

/*
 * Mirrors of the reply limits in invitation-core (rsvp-reply.ts), kept here so the guest's
 * download stays free of the schema library; a unit test keeps the two in step.
 */
export const RSVP_FORM_LIMITS = { name: 80, note: 300, phone: 24 } as const;
const PHONE_PATTERN = /^\+?[\d\s()-]{6,24}$/;

/** What this device remembers about its reply, so the guest can see and change it. */
interface StoredReply {
  readonly token: string;
  readonly attending: boolean;
  readonly name: string;
  readonly guests: number;
  readonly phone: string;
  readonly note: string;
}

type View = 'form' | 'sending' | 'done' | 'replied';
type Problem = 'choice' | 'name' | 'phone' | 'send' | 'closed' | 'busy';

export interface RsvpFormProps {
  readonly action: RsvpFormAction;
  readonly labels: RsvpLabels;
  /** "Kindly reply by …", shown under the title. */
  readonly deadline?: string | undefined;
  /** The template's own button style for the trigger. */
  readonly buttonClassName?: string | undefined;
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );

const storageKey = (action: RsvpFormAction) =>
  `everlune:rsvp:${action.endpoint ?? (typeof location === 'undefined' ? '' : location.pathname)}`;

/** Raised on this page when a reply is saved (the `storage` event only reaches other tabs). */
const SAVED_EVENT = 'everlune:rsvp-saved';

const parseStored = (raw: string | null): StoredReply | null => {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<StoredReply>;
    if (typeof value.token !== 'string' || typeof value.attending !== 'boolean') return null;
    return {
      token: value.token,
      attending: value.attending,
      name: typeof value.name === 'string' ? value.name : '',
      guests: typeof value.guests === 'number' ? value.guests : value.attending ? 1 : 0,
      phone: typeof value.phone === 'string' ? value.phone : '',
      note: typeof value.note === 'string' ? value.note : '',
    };
  } catch {
    return null;
  }
};

const readRaw = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const subscribe = (onChange: () => void) => {
  window.addEventListener('storage', onChange);
  window.addEventListener(SAVED_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(SAVED_EVENT, onChange);
  };
};

const writeStored = (key: string, reply: StoredReply) => {
  try {
    localStorage.setItem(key, JSON.stringify(reply));
  } catch {
    // Private mode or storage full: the reply is saved on the server all the same.
  }
  window.dispatchEvent(new Event(SAVED_EVENT));
};

/** The guest's name from a personal link (`?to=…`), as the envelope greets them. */
const nameFromLink = (): string => {
  try {
    const params = new URLSearchParams(location.search);
    return (params.get('to') ?? params.get('guest') ?? '').trim().slice(0, RSVP_FORM_LIMITS.name);
  } catch {
    return '';
  }
};

/** The theme the form takes from the invitation around its button. */
const THEME_PROPERTIES = [
  '--el-color-background',
  '--el-color-surface',
  '--el-color-text',
  '--el-color-text-muted',
  '--el-color-primary',
  '--el-color-on-primary',
  '--el-color-accent',
  '--el-color-border',
  '--el-font-heading',
  '--el-font-body',
  '--el-font-accent',
] as const;

/**
 * A layer under <body> for the open form, carrying the invitation's theme, direction and
 * language. The form is not placed inside the invitation itself: WebKit (every iPhone browser)
 * does not paint a modal <dialog> whose ancestor clips its overflow, as invitation roots do.
 */
const themedLayer = (trigger: HTMLElement): HTMLElement => {
  const source = trigger.closest<HTMLElement>('[data-template]') ?? document.documentElement;
  const computed = getComputedStyle(source);
  const layer = document.createElement('div');
  layer.setAttribute('data-rsvp-layer', '');
  for (const property of THEME_PROPERTIES) {
    const value = computed.getPropertyValue(property).trim();
    if (value) layer.style.setProperty(property, value);
  }
  layer.style.setProperty('color-scheme', computed.colorScheme);
  layer.dir = computed.direction === 'rtl' ? 'rtl' : 'ltr';
  const lang = source.closest<HTMLElement>('[lang]')?.lang;
  if (lang) layer.lang = lang;
  document.body.append(layer);
  return layer;
};

/** A demo token for examples and previews, where nothing is sent. */
const demoToken = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(18)), (byte) => (byte % 36).toString(36)).join(
    '',
  );

/**
 * Client island: the invitation's reply button and the form it opens.
 *
 * The button renders on the server like any link would; the form (a modal `<dialog>`: a sheet
 * that rises from the bottom on phones, a card on larger screens) mounts only when opened,
 * inside the invitation's root so it keeps the theme's colours, fonts and direction. The
 * guest says whether they are coming, gives their name and how many people (up to the
 * couple's limit), and may leave a phone number and a note. The device remembers the reply,
 * so reopening shows it with a way to change it, and a second send updates the same reply.
 * Without an endpoint (examples, previews) the form works but nothing is sent.
 */
export function RsvpForm({ action, labels, deadline, buttonClassName }: RsvpFormProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  // The open form: the layer it is placed in (see themedLayer) and its text; null when closed.
  const [open, setOpen] = useState<{ host: HTMLElement; text: RsvpSheetLabels } | null>(null);
  const [opening, setOpening] = useState(false);
  const host = open?.host ?? null;
  const key = storageKey(action);
  // This device's reply: unknown on the server, read from storage once in the browser.
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    () => null,
  );
  const stored = useMemo(() => parseStored(raw), [raw]);

  // The layer leaves with the form, and with the invitation if it goes first.
  useEffect(
    () => () => {
      host?.remove();
    },
    [host],
  );

  const close = () => {
    setOpen(null);
    trigger.current?.focus({ preventScroll: true });
  };

  // Fetching the form's text starts as the guest reaches for the button, so it is usually
  // there by the time the tap lands.
  const preload = () => {
    loadRsvpSheetLabels(labels.locale).catch(() => undefined);
  };

  const show = (button: HTMLElement) => {
    if (opening || open) return;
    setOpening(true);
    loadRsvpSheetLabels(labels.locale).then(
      (text) => {
        setOpening(false);
        setOpen({ host: themedLayer(button), text });
      },
      () => {
        // Offline: the button stays as it was and the next tap tries again.
        setOpening(false);
      },
    );
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={buttonClassName}
        aria-haspopup="dialog"
        aria-busy={opening || undefined}
        onPointerEnter={preload}
        onPointerDown={preload}
        onFocus={preload}
        onClick={(event) => {
          show(event.currentTarget);
        }}
      >
        {action.label}
      </button>
      {stored && (
        <p className={styles['status']} data-attending={stored.attending || undefined}>
          <span className={styles['statusMark']} aria-hidden="true">
            {stored.attending ? '✓' : '–'}
          </span>
          {stored.attending ? fill(labels.repliedYes, { count: stored.guests }) : labels.repliedNo}
        </p>
      )}
      {open && (
        <Sheet
          action={action}
          labels={open.text}
          deadline={deadline}
          stored={stored}
          host={open.host}
          onClose={close}
        />
      )}
    </>
  );
}

interface SheetProps {
  readonly action: RsvpFormAction;
  readonly labels: RsvpSheetLabels;
  readonly deadline: string | undefined;
  readonly stored: StoredReply | null;
  readonly host: HTMLElement;
  readonly onClose: () => void;
}

function Sheet({ action, labels, deadline, stored, host, onClose }: SheetProps) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<View>(stored ? 'replied' : 'form');
  const [attending, setAttending] = useState<boolean | null>(stored?.attending ?? null);
  const [name, setName] = useState(stored?.name ?? nameFromLink());
  const [guests, setGuests] = useState(Math.max(1, stored?.guests ?? 1));
  const [phone, setPhone] = useState(stored?.phone ?? '');
  const [note, setNote] = useState(stored?.note ?? '');
  const [problem, setProblem] = useState<Problem | null>(null);
  const [demo, setDemo] = useState(false);
  const max = action.maxGuests;

  // The latest close handler, for the listeners below (attached once).
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  // Open as a modal: focus moves in, the page behind is inert and does not scroll, Escape
  // closes it, and so does a tap on the backdrop (the dialog box itself, outside its panel).
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    const onBackdrop = (event: MouseEvent) => {
      if (event.target === element) closeRef.current();
    };
    element.addEventListener('click', onBackdrop);
    return () => {
      element.removeEventListener('click', onBackdrop);
      root.style.overflow = previous;
    };
  }, []);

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
      setProblem('choice');
      return;
    }
    if (!trimmed) {
      nameInput.current?.focus();
      setProblem('name');
      return;
    }
    if (phone.trim() && !PHONE_PATTERN.test(phone.trim())) {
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

  return createPortal(
    <dialog
      ref={dialog}
      className={styles['sheet']}
      aria-labelledby={titleId}
      data-sw-free=""
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className={styles['panel']}>
        <span className={styles['grabber']} aria-hidden="true" />
        <button
          type="button"
          className={styles['close']}
          aria-label={labels.close}
          onClick={onClose}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>

        {shown ? (
          <div className={styles['result']} role="status">
            <span className={styles['seal']} data-attending={shown.attending || undefined}>
              <svg viewBox="0 0 52 52" aria-hidden="true" focusable="false">
                <circle cx="26" cy="26" r="24" />
                {shown.attending ? <path d="M15 27l7 7 15-16" /> : <path d="M18 26h16" />}
              </svg>
            </span>
            <h2 id={titleId} className={styles['resultTitle']}>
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
              <button type="button" className={styles['primary']} onClick={onClose}>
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
          <form className={styles['form']} noValidate onSubmit={(event) => void submit(event)}>
            <header className={styles['head']}>
              <h2 id={titleId} className={styles['title']}>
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
                aria-invalid={problem === 'name' || undefined}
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

            <p id={`${id}-problem`} className={styles['problem']} role="alert">
              {problem ? problemText[problem] : ''}
            </p>

            <button
              type="submit"
              className={styles['primary']}
              disabled={view === 'sending'}
              aria-busy={view === 'sending' || undefined}
            >
              {view === 'sending' ? labels.sending : stored ? labels.update : labels.submit}
            </button>
            <p className={styles['privacy']}>{labels.privacy}</p>
          </form>
        )}
      </div>
    </dialog>,
    host,
  );
}
