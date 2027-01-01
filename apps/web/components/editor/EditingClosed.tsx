import Link from 'next/link';
import type { Draft } from '@/lib/editor/draft';
import { coupleNames } from '@/lib/editor/to-invitation';
import { AccountMenu } from '../AccountMenu';
import { StudioHeader } from '../checkout/StudioHeader';
import { ContactLinks } from '../ContactLinks';
import { T } from '@/components/language/LanguageProvider';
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
        <h1 className={styles['welcomeTitle']}>
          <T en="Editing is closed" ar="انتهى وقت التعديل" />
        </h1>
        <p className={styles['context']}>
          <bdi>{coupleNames(draft)}</bdi>
        </p>
        <p className={styles['lead']}>
          <T
            en="Editing closed at the end of your wedding day. Your invitation and guest list are still available, and your link stays the same. For help, contact us by"
            ar="انتهت مهلة التعديل بنهاية يوم الزفاف. ما زالت دعوتك متاحة على الرابط نفسه، ويمكنك فتح قائمة ضيوفك. للمساعدة، تواصل معنا على"
          />{' '}
          <ContactLinks />.
        </p>
        <div className={`${styles['invitationActions']} ${styles['closedActions']}`}>
          {slug && (
            <Link className={styles['primary']} href={`/i/${slug}`} target="_blank">
              <T en="Open invitation" ar="افتح الدعوة" />
            </Link>
          )}
          <Link className={styles['secondary']} href={`/account/guests/${id}`}>
            <T en="Guests" ar="الضيوف" />
          </Link>
          <Link className={styles['secondary']} href="/account">
            <T en="My invitations" ar="دعواتي" />
          </Link>
        </div>
        {draft.promotion && <WithdrawPromotion id={id} />}
      </main>
    </div>
  );
}
