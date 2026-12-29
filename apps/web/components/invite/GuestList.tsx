'use client';

import { useId, useRef, useState } from 'react';
import editor from '@/components/editor/Editor.module.css';
import type { GuestInvitation } from '@/lib/invite/card';
import styles from './Invite.module.css';

/** From this many on, finding a name takes a search. */
const SEARCH_FROM = 8;

const day = (time: number, timeZone: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone }).format(time);

/** Whether they have it, and whether it still says what the invitation says. */
const progress = (guest: GuestInvitation, stamp: string, timeZone: string) => {
  if (guest.sharedAt === null) return 'Not sent yet';
  const sent = `Shared ${day(guest.sharedAt, timeZone)}`;
  return guest.cardStamp !== null && guest.cardStamp !== stamp
    ? `${sent}, before your latest changes`
    : sent;
};

/** The personal invitations made so far: open one to send it again, or remove it. */
export function GuestList({
  guests,
  selected,
  stamp,
  timeZone,
  onOpen,
  onRemove,
}: {
  readonly guests: readonly GuestInvitation[];
  readonly selected: string | null;
  /** What photos show now; a guest's own photo may be older. */
  readonly stamp: string;
  readonly timeZone: string;
  readonly onOpen: (code: string) => void;
  readonly onRemove: (code: string) => Promise<boolean>;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [removed, setRemoved] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);

  const needle = query.trim().toLowerCase();
  const shown = guests.filter((guest) => guest.name.toLowerCase().includes(needle));

  const waiting = guests.filter((guest) => guest.sharedAt === null).length;

  const remove = async ({ code, name }: GuestInvitation) => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    const gone = await onRemove(code);
    setBusy(false);
    setFailed(!gone);
    if (!gone) return;
    setConfirming(null);
    setRemoved(`${name}’s invitation was removed.`);
    // Its row, and the button just pressed, are gone.
    heading.current?.focus({ preventScroll: true });
  };

  return (
    <section className={editor['card']} aria-labelledby={`${id}-title`}>
      <h2 ref={heading} id={`${id}-title`} className={styles['heading']} tabIndex={-1}>
        Signed invitations{guests.length > 0 && ` (${String(guests.length)})`}
      </h2>
      <p className={editor['visuallyHidden']} role="status">
        {removed}
      </p>
      {waiting > 0 && waiting < guests.length && (
        <p className={editor['hint']}>{waiting} not sent yet</p>
      )}
      {guests.length === 0 ? (
        <p className={editor['hint']}>
          The invitations you sign are kept here, so you can send any of them again.
        </p>
      ) : (
        <>
          {guests.length >= SEARCH_FROM && (
            <input
              type="search"
              className={editor['input']}
              value={query}
              aria-label="Search guests"
              placeholder="Search guests"
              onChange={(event) => {
                setQuery(event.target.value);
              }}
            />
          )}
          {shown.length === 0 && (
            <p className={editor['hint']} role="status">
              No guest matches “{query.trim()}”.
            </p>
          )}
          <ul className={styles['list']}>
            {shown.map((guest) => (
              <li
                key={guest.code}
                className={styles['row']}
                data-confirming={confirming === guest.code ? '' : undefined}
              >
                <div className={styles['who']}>
                  <p className={styles['name']} dir="auto">
                    {guest.name}
                  </p>
                  <p className={editor['hint']}>
                    {confirming === guest.code
                      ? 'Remove it? Their link will open the invitation without their name.'
                      : progress(guest, stamp, timeZone)}
                  </p>
                </div>
                {confirming === guest.code ? (
                  <div className={styles['rowActions']}>
                    <button
                      type="button"
                      className={styles['danger']}
                      aria-disabled={busy}
                      onClick={() => void remove(guest)}
                    >
                      {busy ? 'Removing…' : 'Remove'}
                    </button>
                    <button
                      type="button"
                      className={styles['small']}
                      disabled={busy}
                      onClick={() => {
                        setConfirming(null);
                        setFailed(false);
                      }}
                    >
                      Keep
                    </button>
                  </div>
                ) : (
                  <div className={styles['rowActions']}>
                    <button
                      type="button"
                      className={styles['small']}
                      aria-current={selected === guest.code ? 'true' : undefined}
                      aria-label={`${guest.sharedAt === null ? 'Send' : 'Send again'}: ${guest.name}`}
                      onClick={() => {
                        onOpen(guest.code);
                      }}
                    >
                      {guest.sharedAt === null ? 'Send' : 'Send again'}
                    </button>
                    <button
                      type="button"
                      className={editor['iconButton']}
                      aria-label={`Remove ${guest.name}’s invitation`}
                      onClick={() => {
                        setConfirming(guest.code);
                        setRemoved('');
                        setFailed(false);
                      }}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="M5 7h14M10 7V5h4v2m-7 0 1 12h8l1-12" />
                      </svg>
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {failed && (
            <p className={editor['error']} role="alert">
              We could not remove it. Check your connection and try again.
            </p>
          )}
        </>
      )}
    </section>
  );
}
