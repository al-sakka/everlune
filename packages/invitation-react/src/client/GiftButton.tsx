'use client';

import type { Locale } from '@everlune/invitation-core';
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
 * Client island: the invitation's gift button and the sheet it opens. The sheet's code and text
 * are fetched only by guests who reach for the button.
 */
export function GiftButton({ endpoint, locale, label, names, className, main }: GiftButtonProps) {
  const sheet = useSheet(async () => {
    const [{ GiftSheet }, labels] = await Promise.all([
      import('./GiftSheet'),
      loadGiftSheetLabels(locale),
    ]);
    return { GiftSheet, labels };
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
          labels={content.labels}
          names={names}
          host={sheet.open.host}
          onClose={sheet.close}
        />
      )}
    </>
  );
}
