import styles from './Landing.module.css';

/**
 * The iPhone's status bar with the Dynamic Island, drawn over a phone screen.
 * `tone` is the colour of the time and icons: dark over a light screen, light over a dark one.
 */
export function StatusBar({ tone = 'dark' }: { readonly tone?: 'dark' | 'light' }) {
  return (
    <div className={styles['statusBar']} data-tone={tone} aria-hidden="true">
      <span className={styles['statusTime']}>9:41</span>
      <span className={styles['island']} />
      <span className={styles['statusIcons']}>
        <svg viewBox="0 0 18 12" className={styles['statusIcon']}>
          <rect x="0" y="8" width="3" height="4" rx="0.8" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="0.8" />
          <rect x="10" y="3" width="3" height="9" rx="0.8" />
          <rect x="15" y="0" width="3" height="12" rx="0.8" />
        </svg>
        <svg viewBox="0 0 16 12" className={styles['statusIcon']}>
          <path d="M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.3A10.4 10.4 0 0 0 8 .4 10.4 10.4 0 0 0 .8 3.3L2 4.6a8.6 8.6 0 0 1 6-2.4Zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.2-1.3A6.7 6.7 0 0 0 8 4c-1.8 0-3.4.7-4.6 1.8l1.2 1.3c.9-.8 2.1-1.3 3.4-1.3Zm0 3.5c-.5 0-1 .2-1.3.5L8 11.6l1.3-1.8c-.3-.3-.8-.5-1.3-.5Z" />
        </svg>
        <svg viewBox="0 0 27 12" className={styles['statusBattery']}>
          <rect x="0.5" y="0.5" width="23" height="11" rx="3.2" />
          <rect x="2" y="2" width="17" height="8" rx="1.8" className={styles['batteryLevel']} />
          <path d="M25 4v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2Z" />
        </svg>
      </span>
    </div>
  );
}
