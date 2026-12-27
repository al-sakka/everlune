import type { ReactNode } from 'react';
import { StudioHeader } from '@/components/checkout/StudioHeader';
import studio from '@/components/editor/Editor.module.css';
import { SignOutIfSignedIn } from '@/components/SignOut';
import { SiteFooter } from '@/components/SiteFooter';
import { CONTACT } from '@/lib/contact';
import styles from './PolicyPage.module.css';

/** The two ways to reach us, inside a sentence. */
export function ContactLinks() {
  return (
    <>
      <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer">
        WhatsApp
      </a>{' '}
      or <a href={CONTACT.email}>email</a>
    </>
  );
}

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
        <SignOutIfSignedIn buttonClassName={studio['account']} />
      </StudioHeader>
      <main className={styles['main']}>
        <h1>{title}</h1>
        <p className={styles['summary']}>{summary}</p>
        <p className={styles['updated']}>Last updated 26 December 2026</p>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
