'use client';

import type { RsvpFormAction } from '@everlune/invitation-core';
import { useMemo, useSyncExternalStore } from 'react';
import type { RsvpLabels } from './labels';
import { fill, parseStored, readRaw, storageKey, subscribe } from './rsvp-reply-store';
import { loadRsvpSheetLabels } from './rsvp-sheet-labels';
import styles from './RsvpForm.module.css';
import { useSheet } from './use-sheet';

export interface RsvpFormProps {
  readonly action: RsvpFormAction;
  readonly labels: RsvpLabels;
  /** "Kindly reply by …", shown under the title. */
  readonly deadline?: string | undefined;
  /** The template's own button style for the trigger. */
  readonly buttonClassName?: string | undefined;
}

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
  const sheet = useSheet(async () => {
    const [{ RsvpSheet }, text] = await Promise.all([
      import('./RsvpSheet'),
      loadRsvpSheetLabels(labels.locale),
    ]);
    return { RsvpSheet, text };
  });
  const key = storageKey(action);
  // This device's reply: unknown on the server, read from storage once in the browser.
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(key),
    () => null,
  );
  const stored = useMemo(() => parseStored(raw), [raw]);

  const content = sheet.open?.content;
  return (
    <>
      <button type="button" className={buttonClassName} {...sheet.trigger}>
        {action.label}
      </button>
      {stored && (
        <p className={styles['status']} data-attending={stored.attending || undefined}>
          <span className={styles['statusMark']} aria-hidden="true">
            <svg viewBox="0 0 16 16" focusable="false">
              <path d={stored.attending ? 'm3.5 8.5 3 3 6-6.6' : 'M4 8h8'} />
            </svg>
          </span>
          {stored.attending ? fill(labels.repliedYes, { count: stored.guests }) : labels.repliedNo}
        </p>
      )}
      {sheet.open && content && (
        <content.RsvpSheet
          action={action}
          labels={content.text}
          deadline={deadline}
          stored={stored}
          host={sheet.open.host}
          onClose={sheet.close}
        />
      )}
    </>
  );
}
