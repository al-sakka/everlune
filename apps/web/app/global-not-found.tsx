import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Page not found · Everlune',
  robots: { index: false, follow: false },
};

/** Routing-level 404 (required because the app has multiple root layouts). Zero JavaScript. */
export default function GlobalNotFound() {
  return (
    <html lang="en" dir="ltr" data-scroll-behavior="smooth">
      <body>
        <main
          style={{
            display: 'grid',
            placeContent: 'center',
            gap: '0.75rem',
            minBlockSize: '100vh',
            padding: '2rem',
            textAlign: 'center',
            fontFamily: 'Georgia, serif',
            color: '#1f1f1f',
            background: '#faf9f7',
          }}
        >
          <h1 style={{ margin: 0, fontWeight: 400 }}>Page not found</h1>
          <p lang="ar" dir="rtl" style={{ margin: 0 }}>
            الصفحة غير موجودة
          </p>
          <p style={{ margin: 0 }}>
            {/* A plain link keeps this page JavaScript-free; client navigation adds nothing here. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" style={{ color: 'inherit' }}>
              Everlune
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
