import { Brand } from '@/components/Brand';
import styles from '@/components/editor/Editor.module.css';

/** The studio's top bar for the sign-in and payment pages. */
export function StudioHeader({ children }: { readonly children?: React.ReactNode }) {
  return (
    <header className={`${styles['palette']} ${styles['header']}`}>
      <Brand />
      <span className={styles['headerTitle']} />
      {children}
    </header>
  );
}
