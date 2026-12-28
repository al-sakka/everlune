'use client';

import type { GiftLists, Locale } from '@everlune/invitation-core';
import { useRef } from 'react';
import { fetchGiftLists, isComplete } from './gift-lists';
import { loadGiftSheetLabels } from './gift-sheet-labels';
import type { GiftNames } from './GiftSheet';
import styles from './GiftButton.module.css';
import { useSheet } from './use-sheet';

export interface GiftButtonProps {
  /** Where the host answers with gift ideas. */
  readonly endpoint: string;
  readonly locale: Locale;
  readonly label: string;
  readonly names: GiftNames;
  /** The template's own button style. */
  readonly className?: string | undefined;
  /** The scene's main action: `className` is used as it is, not as the reply's companion. */
  readonly main?: boolean | undefined;
}

/**
 * Client island: the invitation's gift button and the sheet it opens. The sheet's code, its text
 * and the ideas are fetched only by guests who reach for the button.
 */
export function GiftButton({ endpoint, locale, label, names, className, main }: GiftButtonProps) {
  const lists = useRef<Promise<GiftLists> | null>(null);
  const sheet = useSheet(async () => {
    // Not waited for: the guest answers two questions first. Lists still being written are asked
    // for again the next time the sheet opens.
    lists.current ??= fetchGiftLists(endpoint).then((found) => {
      if (!isComplete(found)) lists.current = null;
      return found;
    });
    const ideas = lists.current;
    const [{ GiftSheet }, labels] = await Promise.all([
      import('./GiftSheet'),
      loadGiftSheetLabels(locale),
    ]);
    return { GiftSheet, labels, ideas };
  });
  const content = sheet.open?.content;
  return (
    <>
      <button
        type="button"
        className={
          main ? className : className ? `${styles['spaced'] ?? ''} ${className}` : styles['button']
        }
        {...sheet.trigger}
      >
        <svg className={styles['icon']} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M4 11h16v9H4zM3 7.5h18V11H3zM12 7.5V20M12 7.5S11 3 8.3 3.6C6 4.2 7 7.5 12 7.5Zm0 0S13 3 15.7 3.6C18 4.2 17 7.5 12 7.5Z" />
        </svg>
        {label}
      </button>
      {sheet.open && content && (
        <content.GiftSheet
          endpoint={endpoint}
          lists={content.ideas}
          labels={content.labels}
          names={names}
          host={sheet.open.host}
          onClose={sheet.close}
        />
      )}
    </>
  );
}
