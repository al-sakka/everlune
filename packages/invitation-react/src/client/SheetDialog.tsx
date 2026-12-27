'use client';

import { type ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import styles from './SheetDialog.module.css';

interface SheetDialogProps {
  readonly host: HTMLElement;
  readonly titleId: string;
  readonly closeLabel: string;
  readonly onClose: () => void;
  readonly children: ReactNode;
}

/**
 * The modal itself: focus moves in, the page behind is inert and does not scroll, and Escape, the
 * close button or a tap on the backdrop closes it.
 */
export function SheetDialog({ host, titleId, closeLabel, onClose, children }: SheetDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  // The latest close handler, for the listener below (attached once).
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (!element.open) element.showModal();
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = 'hidden';
    // The backdrop is the dialog box itself, outside its panel.
    const onBackdrop = (event: MouseEvent) => {
      if (event.target === element) closeRef.current();
    };
    element.addEventListener('click', onBackdrop);
    return () => {
      element.removeEventListener('click', onBackdrop);
      root.style.overflow = previous;
    };
  }, []);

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
        <button type="button" className={styles['close']} aria-label={closeLabel} onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        {children}
      </div>
    </dialog>,
    host,
  );
}
