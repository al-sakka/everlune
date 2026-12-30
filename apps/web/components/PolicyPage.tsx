import type { ReactNode } from 'react';
import { StudioHeader } from '@/components/checkout/StudioHeader';
import { AccountMenuIfSignedIn } from '@/components/AccountMenu';
import { SiteFooter } from '@/components/SiteFooter';
import styles from './PolicyPage.module.css';

/** Privacy, terms and refunds: a plain, readable column. */
export function PolicyPage({
  title,
  summary,
  children,
}: {
  readonly title: string;
  readonly summary: string;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles['page']}>
      <StudioHeader>
        <AccountMenuIfSignedIn />
      </StudioHeader>
      <main className={styles['main']}>
        <h1>{title}</h1>
        <p className={styles['summary']}>{summary}</p>
        <p className={styles['updated']}>Last updated 30 December 2026</p>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
