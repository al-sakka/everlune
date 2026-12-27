'use client';

import {
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useId,
  useRef,
  useState,
} from 'react';
import type { DraftPhoto } from '@/lib/editor/draft';
import { PhotoError, photoUrl, preparePhoto, uploadPhoto } from './photos';
import { fieldId, getIn, useEditor } from './state';
import styles from './Editor.module.css';

/** Upload state shared by single photos and the gallery. */
export function usePhotoUpload(maxSide: number, isPrivate = false) {
  const { id } = useEditor();
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const upload = async (file: File): Promise<DraftPhoto | null> => {
    setError(null);
    setProgress(0);
    try {
      // Private photos are the childhood references for the AI portrait: JPEG, as it expects.
      const prepared = await preparePhoto(file, maxSide, isPrivate ? 'jpeg' : 'webp');
      return await uploadPhoto(id, prepared, { isPrivate, onProgress: setProgress });
    } catch (caught) {
      setError(
        caught instanceof PhotoError ? caught.message : 'Something went wrong with this photo.',
      );
      return null;
    } finally {
      setProgress(null);
    }
  };
  return { upload, progress, error, setError };
}

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif';

interface PhotoFieldProps {
  readonly field: string;
  readonly label: string;
  readonly hint?: ReactNode;
  readonly maxSide: number;
  /** Width / height of the frame the photo is shown in. */
  readonly aspect?: number;
  readonly isPrivate?: boolean;
  readonly optional?: boolean;
  readonly focus?: boolean;
  /**
   * The empty slot takes the photo's shape, so side-by-side portraits line up whether or not
   * each one is filled. Otherwise it is a shorter, wide drop area.
   */
  readonly matchFrame?: boolean;
}

export function PhotoField({
  field,
  label,
  hint,
  maxSide,
  aspect = 4 / 3,
  isPrivate = false,
  optional = true,
  focus = true,
  matchFrame = false,
}: PhotoFieldProps) {
  const { draft, update } = useEditor();
  const photo = getIn(draft, field) as DraftPhoto | undefined;
  const { upload, progress, error } = usePhotoUpload(maxSide, isPrivate);
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const hintId = useId();
  const id = fieldId(field);

  const choose = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const uploaded = await upload(file);
    if (uploaded) update(field, uploaded);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    void choose(event.dataTransfer.files);
  };

  const setFocus = (x: number, y: number) => {
    if (!photo) return;
    const clamp = (n: number) => Math.round(Math.min(100, Math.max(0, n)));
    update(field, { ...photo, focus: { x: clamp(x), y: clamp(y) } });
  };
  // On a completed tap, so a swipe that starts on the photo scrolls the page and moves nothing.
  const onTap = (event: MouseEvent<HTMLButtonElement>) => {
    // Enter and Space click without a position: the arrow keys move the point instead.
    if (event.detail === 0) return;
    const box = event.currentTarget.getBoundingClientRect();
    setFocus(
      ((event.clientX - box.left) / box.width) * 100,
      ((event.clientY - box.top) / box.height) * 100,
    );
  };
  const onKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const current = photo?.focus ?? { x: 50, y: 50 };
    const step = event.shiftKey ? 10 : 4;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const move = moves[event.key];
    if (!move) return;
    event.preventDefault();
    setFocus(current.x + move[0], current.y + move[1]);
  };

  const working = progress !== null;
  return (
    <div className={styles['field']}>
      <div className={styles['labelRow']}>
        <span className={styles['label']} id={`${id}-label`}>
          {label}
          {optional && <span className={styles['optional']}>Optional</span>}
        </span>
      </div>
      {hint && (
        <p id={hintId} className={styles['hint']}>
          {hint}
        </p>
      )}
      <input
        ref={input}
        id={id}
        type="file"
        accept={ACCEPT}
        className={styles['visuallyHidden']}
        aria-labelledby={`${id}-label`}
        tabIndex={-1}
        onChange={(event) => {
          void choose(event.target.files);
          event.target.value = '';
        }}
      />
      {photo && !working ? (
        <div className={styles['photo']}>
          <button
            type="button"
            className={styles['photoFrame']}
            style={{ aspectRatio: String(aspect), backgroundColor: photo.color }}
            onKeyDown={focus ? onKey : undefined}
            onClick={focus ? onTap : () => input.current?.click()}
            aria-label={
              focus
                ? `${label}: set the point to keep in frame (arrow keys move it)`
                : `Replace ${label}`
            }
            aria-describedby={hint ? hintId : undefined}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- the editor's own upload, already sized */}
            <img
              src={photoUrl(photo)}
              alt=""
              draggable={false}
              style={{ objectPosition: `${photo.focus?.x ?? 50}% ${photo.focus?.y ?? 50}%` }}
            />
            {focus && (
              <span
                className={styles['focusDot']}
                style={{
                  insetInlineStart: `${photo.focus?.x ?? 50}%`,
                  insetBlockStart: `${photo.focus?.y ?? 50}%`,
                }}
                aria-hidden="true"
              />
            )}
          </button>
          <div className={styles['photoActions']}>
            {focus && (
              <span className={styles['photoTip']}>Tap the faces to keep them in frame</span>
            )}
            <button
              type="button"
              className={styles['textButton']}
              onClick={() => input.current?.click()}
            >
              Replace
            </button>
            <button
              type="button"
              className={styles['textButton']}
              onClick={() => {
                update(field, undefined);
              }}
            >
              Remove
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={styles['dropzone']}
          style={{ aspectRatio: String(matchFrame ? aspect : Math.max(aspect, 1.6)) }}
          data-match-frame={matchFrame || undefined}
          data-dragging={dragging ? '' : undefined}
          disabled={working}
          aria-describedby={hint ? hintId : undefined}
          onClick={() => input.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => {
            setDragging(false);
          }}
          onDrop={onDrop}
        >
          {working ? (
            <span className={styles['uploadProgress']} role="status">
              <span className={styles['progressBar']}>
                <span style={{ translate: `${Math.round(progress * 100) - 100}% 0` }} />
              </span>
              {progress && progress > 0
                ? `Uploading… ${Math.round(progress * 100)}%`
                : 'Preparing photo…'}
            </span>
          ) : (
            <>
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                width="28"
                height="28"
                className={styles['dropIcon']}
              >
                <rect
                  x="3"
                  y="5"
                  width="18"
                  height="14"
                  rx="2.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                />
                <circle cx="9" cy="10" r="1.8" fill="currentColor" />
                <path
                  d="m4 17 5-5 4 4 2.5-2.5L20 18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinejoin="round"
                />
              </svg>
              <span className={styles['dropTitle']}>Add a photo</span>
              <span className={styles['dropHint']}>Tap to choose, or drop it here</span>
            </>
          )}
        </button>
      )}
      {error && (
        <p className={styles['error']} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
