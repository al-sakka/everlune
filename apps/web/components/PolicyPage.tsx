import type { ReactNode } from 'react';
import { StudioHeader } from '@/components/checkout/StudioHeader';
import { T } from '@/components/language/LanguageProvider';
import type { Words } from '@/lib/language';
import { AccountMenuIfSignedIn } from '@/components/AccountMenu';
import { SiteFooter } from '@/components/SiteFooter';
import styles from './PolicyPage.module.css';

/** Privacy, terms and refunds: a plain, readable column. */
export function PolicyPage({
  title,
  summary,
  children,
}: {
  readonly title: Words;
  readonly summary: Words;
  readonly children: ReactNode;
}) {
  return (
    <div className={styles['page']}>
      <StudioHeader>
        <AccountMenuIfSignedIn />
      </StudioHeader>
      <main className={styles['main']}>
        <h1>
          <T {...title} />
        </h1>
        <p className={styles['summary']}>
          <T {...summary} />
        </p>
        <p className={styles['updated']}>
          <T en="Last updated 1 January 2027" ar="آخر تحديث: 1 يناير 2027" />
        </p>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
