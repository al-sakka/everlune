import type { RenderContext } from '@everlune/invitation-core';
import { localHref } from '@/lib/language';
import { GUEST_OFFER } from '@/lib/pricing';
import styles from './InvitationCredit.module.css';

const COPY = {
  en: { made: 'Made with Everlune', create: 'Make your invitation' },
  ar: { made: 'صُنعت مع Everlune', create: 'أنشئ دعوتك' },
} as const;

/**
 * The small line under a couple's RSVP, in the invitation's own colours and type: a guest
 * who loves it lands on the homepage with the same design playing and their discount ready.
 * Couples can turn it off in the editor.
 */
export function InvitationCredit({ context }: { readonly context: RenderContext }) {
  const copy = COPY[context.document.lang];
  const query = new URLSearchParams({
    ref: GUEST_OFFER.code,
    mood: context.template.id,
  });
  return (
    <p className={styles['credit']}>
      {`${copy.made} · `}
      {/* A new tab: the invitation stays open behind it. */}
      <a href={localHref(`/?${query.toString()}`, context.document.lang)} target="_blank">
        {copy.create}
      </a>
    </p>
  );
}
