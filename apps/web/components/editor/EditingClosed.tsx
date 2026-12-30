import Link from 'next/link';
import { withdrawPromotionAction } from '@/app/(site)/create/actions';
import type { Draft } from '@/lib/editor/draft';
import { coupleNames } from '@/lib/editor/to-invitation';
import { AccountMenu } from '../AccountMenu';
import { StudioHeader } from '../checkout/StudioHeader';
import { ContactLinks } from '../ContactLinks';
import styles from './Editor.module.css';

/**
 * In place of the editor once the wedding day is over (lib/editor/edit-rules.ts). The permission to
 * show the invitation in our ads can still be withdrawn: we promise that at any time.
 */
export function EditingClosed({
  id,
  slug,
  draft,
}: {
  readonly id: string;
  readonly slug: string | null;
  readonly draft: Draft;
}) {
  return (
    <div className={styles['studio']}>
      <StudioHeader>
        <AccountMenu />
      </StudioHeader>
      <main className={styles['welcome']}>
        <p className={styles['context']}>{coupleNames(draft)}</p>
        <h1 className={styles['welcomeTitle']}>Editing is closed</h1>
        <p className={styles['lead']}>
          Your wedding day has passed, so this invitation can no longer be changed. It stays online
          at the same link, with your guest list. Need help? Write to us by <ContactLinks />.
        </p>
        <div className={styles['invitationActions']}>
          {slug && (
            <Link className={styles['primary']} href={`/i/${slug}`} target="_blank">
              Open invitation
            </Link>
          )}
          <Link className={styles['secondary']} href={`/account/guests/${id}`}>
            Guests
          </Link>
          <Link className={styles['secondary']} href="/account">
            My invitations
          </Link>
        </div>
        {draft.promotion && (
          <form className={styles['card']} action={withdrawPromotionAction.bind(null, id)}>
            <p className={styles['hint']}>
              You allowed Everlune to show your invitation in its ads and social media.
            </p>
            <button type="submit" className={styles['secondary']}>
              Stop showing it
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
