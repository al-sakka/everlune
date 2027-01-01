import type { Metadata } from 'next';
import './globals.css';
import './brand.css';

export const metadata: Metadata = {
  title: 'Page not found · تعذّر العثور على الصفحة',
  robots: { index: false, follow: false },
};

/** Routing-level 404 (required because the app has multiple root layouts). Zero JavaScript. */
export default function GlobalNotFound() {
  return (
    <html lang="en" dir="ltr" data-scroll-behavior="smooth">
      {/* Extensions such as Grammarly add attributes to <body> before React hydrates. */}
      <body suppressHydrationWarning>
        <main
          style={{
            display: 'grid',
            placeContent: 'center',
            gap: '0.75rem',
            minBlockSize: '100vh',
            padding: '2rem',
            textAlign: 'center',
            fontFamily: 'var(--site-sans)',
            color: 'var(--site-ink)',
            background: 'var(--site-pearl)',
          }}
        >
          <h1
            style={{
              margin: 0,
              fontWeight: 400,
              fontFamily: "'Palatino Linotype', Palatino, Georgia, serif",
            }}
          >
            Page not found
          </h1>
          <p lang="ar" dir="rtl" style={{ margin: 0, fontSize: '1.75rem' }}>
            تعذّر العثور على الصفحة
          </p>
          <p style={{ margin: 0 }}>
            {/* A plain link keeps this page JavaScript-free; client navigation adds nothing here. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a
              href="/"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                minBlockSize: '2.75rem',
                paddingInline: '0.75rem',
                color: 'var(--site-accent)',
                textUnderlineOffset: '0.2em',
              }}
            >
              Go to Everlune ·{' '}
              <span lang="ar" dir="rtl">
                العودة إلى Everlune
              </span>
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
