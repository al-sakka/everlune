'use client';

import { useEffect, useRef, useState } from 'react';
import editor from '@/components/editor/Editor.module.css';
import { type GuestInvitation, guestPath, inviteMessage } from '@/lib/invite/card';
import styles from './Invite.module.css';
import type { PhotoState, useGuestPhoto } from './use-guest-photo';

type Note = { readonly tone: 'ok' | 'problem'; readonly text: string };

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

/** What is not as it should be with the photo, and whether trying again can help. */
const TROUBLE: Partial<Record<PhotoState, { readonly text: string; readonly retry: boolean }>> = {
  failed: { text: 'We could not make the photo.', retry: true },
  partial: { text: 'Part of the photo did not load.', retry: true },
  unsaved: { text: 'The link will not show their photo in chats yet.', retry: true },
  full: {
    text: 'Send the photo with the link: chats cannot show it beside the link until tomorrow.',
    retry: false,
  },
};

/** Typed as always there, but missing in some browsers. */
const sharesFiles = () =>
  'canShare' in navigator &&
  navigator.canShare({ files: [new File([], 'photo.jpg', { type: 'image/jpeg' })] });

/** A signed invitation, ready to send: the photo and the guest's own link together. */
export function ShareGuest({
  guest,
  slug,
  couple,
  photo,
  existed,
  onShared,
  onFix,
  onAnother,
}: {
  readonly guest: GuestInvitation;
  readonly slug: string;
  readonly couple: string;
  readonly photo: ReturnType<typeof useGuestPhoto>;
  /** They asked for a guest who already had one. */
  readonly existed: boolean;
  readonly onShared: () => void;
  readonly onFix: () => void;
  readonly onAnother: () => void;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [canShareFiles] = useState(sharesFiles);
  const url = `${window.location.origin}${guestPath(slug, guest.code)}`;
  const message = inviteMessage(guest.name, couple, url);
  const { file, state } = photo;
  // Chats fetch the link's picture once, as it is sent: it has to be stored by then.
  const trouble = TROUBLE[state];
  const sharing = useRef(false);
  const preparing = state === 'drawing' || state === 'saving';

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  const share = async () => {
    // The sheet takes a moment to open, and refuses a second tap meanwhile.
    if (!file || preparing || sharing.current) return;
    sharing.current = true;
    // Some apps keep only the photo: the message is on the clipboard for them. Not awaited, as
    // the share sheet must open within the tap.
    const copied = copyText(message);
    try {
      await navigator.share({ files: [file], text: message });
      onShared();
      setNote({
        tone: 'ok',
        text: (await copied)
          ? 'If the link did not arrive with the photo, paste it: we copied the message for you.'
          : 'If the link did not arrive with the photo, copy it from here.',
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setNote({
        tone: 'problem',
        text: 'This device could not share the photo. Save it, then send the link on WhatsApp.',
      });
    } finally {
      sharing.current = false;
    }
  };

  const copy = async () => {
    if (await copyText(message)) {
      setNote({ tone: 'ok', text: 'Message and link copied.' });
      onShared();
    } else {
      window.prompt('Copy the message', message);
    }
  };

  const save = () => {
    if (!file) return;
    const href = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = href;
    link.download = file.name;
    link.click();
    setTimeout(() => {
      URL.revokeObjectURL(href);
    }, 10_000);
  };

  const whatsApp = (look: string | undefined, label: string) =>
    preparing ? (
      <button type="button" className={look} aria-disabled>
        {canShareFiles ? label : 'Preparing the photo…'}
      </button>
    ) : (
      <a
        className={look}
        href={`https://wa.me/?text=${encodeURIComponent(message)}`}
        target="_blank"
        rel="noreferrer"
        onClick={onShared}
      >
        {label}
      </a>
    );

  return (
    <div className={styles['ready']}>
      <div className={styles['readyHead']}>
        <h2 ref={heading} tabIndex={-1} className={styles['readyTitle']}>
          <bdi>{guest.name}</bdi>
          <span className={styles['readyState']}>
            {existed ? 'Already signed, ready to send again' : 'Signed and ready to send'}
          </span>
        </h2>
        <button type="button" className={editor['textButton']} onClick={onFix}>
          Fix the name
        </button>
      </div>
      <div className={styles['shareActions']}>
        {canShareFiles ? (
          <button
            type="button"
            className={editor['primary']}
            disabled={!preparing && !file}
            aria-disabled={preparing}
            onClick={() => void share()}
          >
            {preparing ? 'Preparing the photo…' : 'Share photo and link'}
          </button>
        ) : (
          whatsApp(editor['primary'], 'Send on WhatsApp')
        )}
        <div className={styles['otherWays']}>
          {canShareFiles && whatsApp(styles['small'], 'WhatsApp')}
          <button type="button" className={styles['small']} onClick={() => void copy()}>
            Copy link
          </button>
          <button type="button" className={styles['small']} disabled={!file} onClick={save}>
            Save photo
          </button>
        </div>
      </div>
      <p
        className={`${styles['note'] ?? ''} ${editor[note?.tone === 'problem' ? 'error' : 'hint'] ?? ''}`}
        role="status"
        aria-live="polite"
      >
        {note?.text}
      </p>
      {existed && (
        <p className={editor['hint']}>
          Another guest with the same name? Add their family name, so each has their own link.
        </p>
      )}
      {trouble && (
        <p className={editor['error']} role="alert">
          {trouble.text}{' '}
          {trouble.retry && (
            <button type="button" className={editor['textButton']} onClick={photo.retry}>
              Try again
            </button>
          )}
        </p>
      )}
      <p className={editor['hint']}>
        <a href={url} target="_blank" rel="noreferrer" className={styles['link']}>
          {url.replace(/^https?:\/\//, '')}
        </a>
        <span className={styles['proof']}>
          Digitally signed for this name only, no. {guest.number}
        </span>
      </p>
      <button type="button" className={editor['secondary']} onClick={onAnother}>
        Invite someone else
      </button>
    </div>
  );
}
