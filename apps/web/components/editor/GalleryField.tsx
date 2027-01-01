'use client';

import { useEffect, useRef, useState } from 'react';
import type { DraftPhoto } from '@/lib/editor/draft';
import { PlusIcon } from '../icons';
import { useSay } from '@/components/language/LanguageProvider';
import { inBoth, type Words } from '@/lib/language';
import { OPTIONAL } from './fields';
import { PhotoError, photoUrl, preparePhoto, uploadPhoto } from './photos';
import { fieldId, useEditor } from './state';
import styles from './Editor.module.css';

const MAX = 24;
const FAILED: Words = { en: 'upload failed', ar: 'فشل الرفع' };

/** The gallery: many photos at once, uploaded two at a time, reorderable. */
export function GalleryField() {
  const say = useSay();
  const { id, draft, replace } = useEditor();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(0);
  const [errors, setErrors] = useState<Words[]>([]);
  const photos = draft.gallery;

  const add = async (files: FileList | null) => {
    if (!files) return;
    const room = MAX - photos.length;
    const chosen = Array.from(files).slice(0, Math.max(0, room));
    const problems: Words[] =
      files.length > room
        ? [
            {
              en: `Only ${MAX} photos fit in the gallery.`,
              ar: `يمكنك إضافة ما يصل إلى ${MAX} صورة إلى الألبوم.`,
            },
          ]
        : [];
    setErrors([]);
    setRemoved(null);
    setPending((count) => count + chosen.length);
    const queue = [...chosen];
    const worker = async () => {
      for (let file = queue.shift(); file; file = queue.shift()) {
        try {
          const photo = await uploadPhoto(id, await preparePhoto(file, 2000));
          replace((next) => {
            if (next.gallery.length < MAX) next.gallery.push(photo);
          });
        } catch (caught) {
          problems.push(
            inBoth(
              (language) =>
                `${file.name}: ${(caught instanceof PhotoError ? caught.words : FAILED)[language]}`,
            ),
          );
        } finally {
          setPending((count) => count - 1);
        }
      }
    };
    await Promise.all([worker(), worker()]);
    setErrors(problems);
  };

  const list = useRef<HTMLUListElement>(null);
  const undo = useRef<HTMLButtonElement>(null);
  /** Said to screen readers after a move. */
  const [moved, setMoved] = useState<Words | null>(null);
  /** The photo just removed: it can come back until the gallery changes again. */
  const [removed, setRemoved] = useState<{ photo: DraftPhoto; index: number } | null>(null);
  // The button that was pressed may be gone, or disabled at an end: where the keyboard goes next.
  const [focus, setFocus] = useState<{ key: string; move: 'earlier' | 'later' } | null>(null);
  useEffect(() => {
    if (!focus) return;
    const item = Array.from(list.current?.children ?? []).find(
      (element) => element instanceof HTMLElement && element.dataset['photo'] === focus.key,
    );
    const pressed = item?.querySelector<HTMLButtonElement>(`[data-move=${focus.move}]`);
    const target = pressed?.disabled
      ? // The only photo cannot move either way: its remove button is left.
        (item?.querySelector<HTMLButtonElement>('[data-move]:not(:disabled)') ??
        item?.querySelector<HTMLButtonElement>('button:not(:disabled)'))
      : pressed;
    target?.focus();
  }, [focus]);
  useEffect(() => {
    if (removed) undo.current?.focus();
  }, [removed]);

  const move = (photo: DraftPhoto, from: number, to: number) => {
    replace((next) => {
      const [taken] = next.gallery.splice(from, 1);
      if (taken) next.gallery.splice(to, 0, taken);
    });
    setRemoved(null);
    setMoved({
      en: `Photo moved to ${to + 1} of ${photos.length}`,
      ar: `ترتيب الصورة الآن ${to + 1} من ${photos.length}`,
    });
    setFocus({ key: photo.key, move: to < from ? 'earlier' : 'later' });
  };
  const remove = (photo: DraftPhoto, index: number) => {
    replace((next) => void next.gallery.splice(index, 1));
    setMoved(null);
    setRemoved({ photo, index });
  };
  const restore = () => {
    if (!removed) return;
    const { photo, index } = removed;
    replace((next) => void next.gallery.splice(index, 0, photo));
    setRemoved(null);
    setMoved({ en: 'Photo put back', ar: 'عادت الصورة إلى موضعها' });
    setFocus({ key: photo.key, move: 'later' });
  };

  return (
    <div className={styles['field']}>
      <div className={styles['labelRow']}>
        <span className={styles['label']} id={`${fieldId('gallery')}-label`}>
          {say({ en: 'Gallery', ar: 'ألبوم الصور' })}{' '}
          <span className={styles['optional']}>{say(OPTIONAL)}</span>
        </span>
        <span className={styles['count']}>
          {photos.length}/{MAX}
        </span>
      </div>
      <p className={styles['hint']}>
        {say({
          en: 'Choose the photos you love seeing together. Six to twelve work well here.',
          ar: 'اختارا الصور التي تحبّان العودة إليها معًا. نوصي بألبوم يضمّ 6 إلى 12 صورة.',
        })}
      </p>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif"
        multiple
        className={styles['visuallyHidden']}
        tabIndex={-1}
        aria-labelledby={`${fieldId('gallery')}-label`}
        onChange={(event) => {
          void add(event.target.files);
          event.target.value = '';
        }}
      />
      <ul
        ref={list}
        className={styles['gallery']}
        aria-label={say({ en: 'Gallery photos', ar: 'صور الألبوم' })}
      >
        {photos.map((photo: DraftPhoto, index) => (
          <li
            key={photo.key}
            data-photo={photo.key}
            className={styles['galleryItem']}
            style={{ backgroundColor: photo.color }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- the editor's own upload */}
            <img
              src={photoUrl(photo)}
              alt={say({
                en: `${index + 1} of ${photos.length} in the gallery`,
                ar: `${index + 1} من ${photos.length} في الألبوم`,
              })}
              loading="lazy"
              decoding="async"
            />
            <button
              type="button"
              className={styles['galleryRemove']}
              aria-label={say({ en: `Remove photo ${index + 1}`, ar: `احذف الصورة ${index + 1}` })}
              onClick={() => {
                remove(photo, index);
              }}
            >
              <svg aria-hidden="true" focusable="false" viewBox="0 0 16 16" width="16" height="16">
                <path
                  d="m4.5 4.5 7 7m0-7-7 7"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div className={styles['galleryTools']}>
              <button
                type="button"
                aria-label={say({
                  en: `Move photo ${index + 1} earlier`,
                  ar: `قدّم الصورة ${index + 1}`,
                })}
                data-move="earlier"
                disabled={index === 0}
                onClick={() => {
                  move(photo, index, index - 1);
                }}
              >
                <svg
                  aria-hidden="true"
                  focusable="false"
                  viewBox="0 0 16 16"
                  width="16"
                  height="16"
                >
                  <path
                    d="m10 4-4 4 4 4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                aria-label={say({
                  en: `Move photo ${index + 1} later`,
                  ar: `أخّر الصورة ${index + 1}`,
                })}
                data-move="later"
                disabled={index === photos.length - 1}
                onClick={() => {
                  move(photo, index, index + 1);
                }}
              >
                <svg
                  aria-hidden="true"
                  focusable="false"
                  viewBox="0 0 16 16"
                  width="16"
                  height="16"
                >
                  <path
                    d="m6 4 4 4-4 4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
          </li>
        ))}
        {Array.from({ length: pending }, (_, index) => (
          <li key={`pending-${String(index)}`} className={styles['galleryPending']} role="status">
            <span className={styles['spinner']} aria-hidden="true" />
            <span className={styles['visuallyHidden']}>
              {say({ en: 'Uploading photo', ar: 'جارٍ رفع الصورة' })}
            </span>
          </li>
        ))}
        {photos.length + pending < MAX && (
          <li>
            <button
              type="button"
              className={styles['galleryAdd']}
              onClick={() => input.current?.click()}
            >
              <PlusIcon size={22} />
              {say({ en: 'Add photos', ar: 'أضف صورًا' })}
            </button>
          </li>
        )}
      </ul>
      <p className={styles['visuallyHidden']} role="status">
        {moved && say(moved)}
      </p>
      {removed && (
        <p className={styles['galleryUndo']} role="status">
          {say({ en: 'Photo removed.', ar: 'حُذفت الصورة.' })}{' '}
          <button ref={undo} type="button" className={styles['textButton']} onClick={restore}>
            {say({ en: 'Undo', ar: 'تراجع' })}
          </button>
        </p>
      )}
      {errors.map((message) => (
        <p key={message.en} className={styles['error']} role="alert">
          {say(message)}
        </p>
      ))}
    </div>
  );
}
