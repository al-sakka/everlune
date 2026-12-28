'use client';

import { useEffect, useRef, useState } from 'react';
import type { DraftPhoto } from '@/lib/editor/draft';
import { PlusIcon } from '../icons';
import { PhotoError, photoUrl, preparePhoto, uploadPhoto } from './photos';
import { fieldId, useEditor } from './state';
import styles from './Editor.module.css';

const MAX = 24;

/** The gallery: many photos at once, uploaded two at a time, reorderable. */
export function GalleryField() {
  const { id, draft, replace } = useEditor();
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const photos = draft.gallery;

  const add = async (files: FileList | null) => {
    if (!files) return;
    const room = MAX - photos.length;
    const chosen = Array.from(files).slice(0, Math.max(0, room));
    const problems: string[] =
      files.length > room ? [`Only ${MAX} photos fit in the gallery.`] : [];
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
            `${file.name}: ${caught instanceof PhotoError ? caught.message : 'upload failed'}`,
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
  const [moved, setMoved] = useState('');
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
    setMoved(`Photo moved to ${to + 1} of ${photos.length}`);
    setFocus({ key: photo.key, move: to < from ? 'earlier' : 'later' });
  };
  const remove = (photo: DraftPhoto, index: number) => {
    replace((next) => void next.gallery.splice(index, 1));
    setMoved('');
    setRemoved({ photo, index });
  };
  const restore = () => {
    if (!removed) return;
    const { photo, index } = removed;
    replace((next) => void next.gallery.splice(index, 0, photo));
    setRemoved(null);
    setMoved('Photo put back');
    setFocus({ key: photo.key, move: 'later' });
  };

  return (
    <div className={styles['field']}>
      <div className={styles['labelRow']}>
        <span className={styles['label']} id={`${fieldId('gallery')}-label`}>
          Gallery <span className={styles['optional']}>Optional</span>
        </span>
        <span className={styles['count']}>
          {photos.length}/{MAX}
        </span>
      </div>
      <p className={styles['hint']}>Your favourite photos together. Six to twelve look best.</p>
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
      <ul ref={list} className={styles['gallery']} aria-label="Gallery photos">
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
              alt={`${index + 1} of ${photos.length} in the gallery`}
              loading="lazy"
              decoding="async"
            />
            <button
              type="button"
              className={styles['galleryRemove']}
              aria-label={`Remove photo ${index + 1}`}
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
                aria-label={`Move photo ${index + 1} earlier`}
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
                aria-label={`Move photo ${index + 1} later`}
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
            <span className={styles['visuallyHidden']}>Uploading photo</span>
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
              Add photos
            </button>
          </li>
        )}
      </ul>
      <p className={styles['visuallyHidden']} role="status">
        {moved}
      </p>
      {removed && (
        <p className={styles['galleryUndo']} role="status">
          Photo removed.
          <button ref={undo} type="button" className={styles['textButton']} onClick={restore}>
            Undo
          </button>
        </p>
      )}
      {errors.map((message) => (
        <p key={message} className={styles['error']} role="alert">
          {message}
        </p>
      ))}
    </div>
  );
}
