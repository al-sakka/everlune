'use client';

import { useEffect, useRef, useState } from 'react';
import editor from '@/components/editor/Editor.module.css';
import { useSay } from '@/components/language/LanguageProvider';
import type { Language, Words } from '@/lib/language';
import { type GuestInvitation, guestPath, inviteMessage } from '@/lib/invite/card';
import styles from './Invite.module.css';
import type { PhotoState, useGuestPhoto } from './use-guest-photo';

type Note = { readonly tone: 'ok' | 'problem'; readonly text: Words };

const copyText = async (text: string): Promise<boolean> => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

/** What is not as it should be with the photo, and whether trying again can help. */
const TROUBLE: Partial<Record<PhotoState, { readonly text: Words; readonly retry: boolean }>> = {
  failed: {
    text: { en: 'We could not make the photo.', ar: 'تعذّر تجهيز الصورة.' },
    retry: true,
  },
  partial: {
    text: { en: 'Part of the photo did not load.', ar: 'تعذّر تحميل جزء من الصورة.' },
    retry: true,
  },
  unsaved: {
    text: {
      en: 'The link will not show their photo in chats yet.',
      ar: 'معاينة صورة الضيف غير متاحة بعد عند مشاركة الرابط في المحادثة.',
    },
    retry: true,
  },
  full: {
    text: {
      en: 'Send the photo with the link: chats cannot show it beside the link until tomorrow.',
      ar: 'أرسل الصورة مع الرابط. ستتوفّر معاينة الصورة في المحادثة غدًا.',
    },
    retry: false,
  },
};

const PREPARING: Words = { en: 'Preparing the photo…', ar: 'جارٍ تجهيز الصورة…' };

/** Typed as always there, but missing in some browsers. */
const sharesFiles = () =>
  'canShare' in navigator &&
  navigator.canShare({ files: [new File([], 'photo.jpg', { type: 'image/jpeg' })] });

/** A signed invitation, ready to send: the photo and the guest's own link together. */
export function ShareGuest({
  guest,
  slug,
  couple,
  language,
  photo,
  existed,
  onShared,
  onFix,
  onAnother,
}: {
  readonly guest: GuestInvitation;
  readonly slug: string;
  readonly couple: string;
  /** The invitation's, which the message is in too. */
  readonly language: Language;
  readonly photo: ReturnType<typeof useGuestPhoto>;
  /** They asked for a guest who already had one. */
  readonly existed: boolean;
  readonly onShared: () => void;
  readonly onFix: () => void;
  readonly onAnother: () => void;
}) {
  const say = useSay();
  const heading = useRef<HTMLHeadingElement>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [canShareFiles] = useState(sharesFiles);
  const url = `${window.location.origin}${guestPath(slug, guest.code)}`;
  const message = inviteMessage(guest.name, couple, url, language);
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
          ? {
              en: 'If the link did not arrive with the photo, paste it: we copied the message for you.',
              ar: 'إذا أُرسلت الصورة وحدها، فألصق الرسالة التي نسخناها لك.',
            }
          : {
              en: 'If the link did not arrive with the photo, copy it from here.',
              ar: 'إذا أُرسلت الصورة وحدها، فانسخ الرابط من هنا.',
            },
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setNote({
        tone: 'problem',
        text: {
          en: 'This device could not share the photo. Save it, then send the link on WhatsApp.',
          ar: 'تعذّرت مشاركة الصورة من هذا الجهاز. احفظها وأرسل الرابط عبر واتساب.',
        },
      });
    } finally {
      sharing.current = false;
    }
  };

  const copy = async () => {
    if (await copyText(message)) {
      setNote({
        tone: 'ok',
        text: { en: 'Message and link copied.', ar: 'نُسخت الرسالة والرابط.' },
      });
      onShared();
    } else {
      window.prompt(say({ en: 'Copy the message', ar: 'انسخ الرسالة' }), message);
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
        {canShareFiles ? label : say(PREPARING)}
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
            {existed
              ? say({
                  en: 'Already signed, ready to send again',
                  ar: 'سبق توقيع هذه الدعوة، وهي جاهزة لإعادة الإرسال',
                })
              : say({ en: 'Signed and ready to send', ar: 'الدعوة موقّعة وجاهزة للإرسال' })}
          </span>
        </h2>
        <button type="button" className={editor['textButton']} onClick={onFix}>
          {say({ en: 'Fix the name', ar: 'صحّح الاسم' })}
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
            {preparing
              ? say(PREPARING)
              : say({ en: 'Share photo and link', ar: 'شارك الصورة والرابط' })}
          </button>
        ) : (
          whatsApp(editor['primary'], say({ en: 'Send on WhatsApp', ar: 'أرسل عبر واتساب' }))
        )}
        <div className={styles['otherWays']}>
          {canShareFiles && whatsApp(styles['small'], say({ en: 'WhatsApp', ar: 'واتساب' }))}
          <button type="button" className={styles['small']} onClick={() => void copy()}>
            {say({ en: 'Copy link', ar: 'انسخ الرابط' })}
          </button>
          <button type="button" className={styles['small']} disabled={!file} onClick={save}>
            {say({ en: 'Save photo', ar: 'احفظ الصورة' })}
          </button>
        </div>
      </div>
      <p
        className={`${styles['note'] ?? ''} ${editor[note?.tone === 'problem' ? 'error' : 'hint'] ?? ''}`}
        role="status"
        aria-live="polite"
      >
        {note && say(note.text)}
      </p>
      {existed && (
        <p className={editor['hint']}>
          {say({
            en: 'Another guest with the same name? Add their family name, so each has their own link.',
            ar: 'هل هناك ضيف آخر بالاسم نفسه؟ أضف اسم العائلة ليحصل كل ضيف على رابط خاص.',
          })}
        </p>
      )}
      {trouble && (
        <p className={editor['error']} role="alert">
          {say(trouble.text)}{' '}
          {trouble.retry && (
            <button type="button" className={editor['textButton']} onClick={photo.retry}>
              {say({ en: 'Try again', ar: 'حاول مجددًا' })}
            </button>
          )}
        </p>
      )}
      <p className={editor['hint']}>
        <a href={url} target="_blank" rel="noreferrer" className={styles['link']} dir="ltr">
          {url.replace(/^https?:\/\//, '')}
        </a>
        <span className={styles['proof']}>
          {say({
            en: 'Digitally signed for this name only, no.',
            ar: 'موقّعة رقميًا لهذا الاسم وحده، رقم',
          })}{' '}
          <bdi>{guest.number}</bdi>
        </span>
      </p>
      <button type="button" className={editor['secondary']} onClick={onAnother}>
        {say({ en: 'Invite someone else', ar: 'ادعُ ضيفًا آخر' })}
      </button>
    </div>
  );
}
