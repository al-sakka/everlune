'use client';

import { type MouseEvent as ReactMouseEvent, useEffect, useState } from 'react';

/** The theme a sheet takes from the invitation around its button. */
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
 * A layer under <body> for an open sheet, carrying the invitation's theme, direction and
 * language. It is not placed inside the invitation itself: WebKit (every iPhone browser)
 * does not paint a modal <dialog> whose ancestor clips its overflow, as invitation roots do.
 */
const themedLayer = (trigger: HTMLElement): HTMLElement => {
  const source = trigger.closest<HTMLElement>('[data-template]') ?? document.documentElement;
  const computed = getComputedStyle(source);
  const layer = document.createElement('div');
  layer.setAttribute('data-sheet-layer', '');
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

/**
 * Opens a sheet from a button. `load` fetches what the sheet needs (its text, its code), which
 * starts as the guest reaches for the button, so it is usually there by the time the tap lands.
 */
export const useSheet = <T>(load: () => Promise<T>) => {
  // The layer the sheet is placed in (see themedLayer) and what was loaded; null when closed.
  const [open, setOpen] = useState<{
    host: HTMLElement;
    content: T;
    button: HTMLElement;
  } | null>(null);
  const [opening, setOpening] = useState(false);
  const host = open?.host;
  const button = open?.button;

  // The layer leaves with the sheet, and with the invitation if it goes first. Only then can the
  // button take the focus back: while the sheet is modal, the page behind it is inert.
  useEffect(
    () => () => {
      host?.remove();
      button?.focus({ preventScroll: true });
    },
    [host, button],
  );

  const preload = () => {
    load().catch(() => undefined);
  };

  return {
    open,
    close: () => {
      setOpen(null);
    },
    /** For the button that opens the sheet. */
    trigger: {
      'aria-haspopup': 'dialog',
      'aria-busy': opening || undefined,
      onPointerEnter: preload,
      onPointerDown: preload,
      onFocus: preload,
      onClick: (event: ReactMouseEvent<HTMLElement>) => {
        if (opening || open) return;
        const element = event.currentTarget;
        setOpening(true);
        load().then(
          (content) => {
            setOpening(false);
            setOpen({ host: themedLayer(element), content, button: element });
          },
          () => {
            // Offline: the button stays as it was and the next tap tries again.
            setOpening(false);
          },
        );
      },
    },
  } as const;
};
