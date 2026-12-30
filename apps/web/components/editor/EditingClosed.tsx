import Link from 'next/link';
import type { Draft } from '@/lib/editor/draft';
import { coupleNames } from '@/lib/editor/to-invitation';
import { AccountMenu } from '../AccountMenu';
import { StudioHeader } from '../checkout/StudioHeader';
import { ContactLinks } from '../ContactLinks';
import { WithdrawPromotion } from './WithdrawPromotion';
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
        <h1 className={styles['welcomeTitle']}>Editing is closed</h1>
        <p className={styles['context']}>{coupleNames(draft)}</p>
        <p className={styles['lead']}>
          Your wedding day has passed, so this invitation can no longer be changed. It stays online
          at the same link, with your guest list. Need help? Write to us by <ContactLinks />.
        </p>
        <div className={`${styles['invitationActions']} ${styles['closedActions']}`}>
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
        {draft.promotion && <WithdrawPromotion id={id} />}
      </main>
    </div>
  );
}
