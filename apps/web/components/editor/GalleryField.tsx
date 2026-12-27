'use client';

import { useRef, useState } from 'react';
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

  const move = (from: number, to: number) => {
    replace((next) => {
      const [photo] = next.gallery.splice(from, 1);
      if (photo) next.gallery.splice(to, 0, photo);
    });
  };
  const remove = (index: number) => {
    replace((next) => void next.gallery.splice(index, 1));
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
      <ul className={styles['gallery']} aria-label="Gallery photos">
        {photos.map((photo: DraftPhoto, index) => (
          <li
            key={photo.key}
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
            <div className={styles['galleryTools']}>
              <button
                type="button"
                aria-label={`Move photo ${index + 1} earlier`}
                disabled={index === 0}
                onClick={() => {
                  move(index, index - 1);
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
                aria-label={`Remove photo ${index + 1}`}
                onClick={() => {
                  remove(index);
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
                    d="m4.5 4.5 7 7m0-7-7 7"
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
                disabled={index === photos.length - 1}
                onClick={() => {
                  move(index, index + 1);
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
      {errors.map((message) => (
        <p key={message} className={styles['error']} role="alert">
          {message}
        </p>
      ))}
    </div>
  );
}
