import type { RenderContext } from '@everlune/invitation-core';
import Link from 'next/link';

const COPY = {
  en: { made: 'Made with', cta: 'Create yours' },
  ar: { made: 'صُمّمت مع', cta: 'اصنع دعوتك' },
} as const;

/**
 * A quiet credit after a published invitation: every guest who loves it can find us.
 * Inline styles in the invitation's own palette, so it costs no stylesheet request.
 */
export function MadeWith({ context }: { readonly context: RenderContext }) {
  const { colors } = context.theme.tokens;
  const copy = context.document.lang === 'ar' ? COPY.ar : COPY.en;
  return (
    <footer
      style={{
        padding: '1.75rem 1rem 2.25rem',
        textAlign: 'center',
        fontFamily: 'system-ui, sans-serif',
        fontSize: '0.8rem',
        letterSpacing: '0.04em',
        color: colors.textMuted,
        backgroundColor: colors.background,
      }}
    >
      {copy.made} <bdi>Everlune</bdi> ·{' '}
      <Link href="/?utm_source=invitation" prefetch={false} style={{ color: colors.text }}>
        {copy.cta}
      </Link>
    </footer>
  );
}
