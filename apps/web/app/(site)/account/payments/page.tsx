import { notFound, redirect } from 'next/navigation';
import { T } from '@/components/language/LanguageProvider';
import { AccountMenu } from '@/components/AccountMenu';
import { DecideButton } from '@/components/checkout/DecideButton';
import checkout from '@/components/checkout/Checkout.module.css';
import { StudioHeader } from '@/components/checkout/StudioHeader';
import styles from '@/components/editor/Editor.module.css';
import { dateFormat, inBoth, type Words } from '@/lib/language';
import { money } from '@/lib/money';
import { listTransfers, mayApprove, type Transfer } from '@/lib/server/instapay';
import { titled } from '@/lib/server/language';
import { getPlatform } from '@/lib/server/platform';
import { currentUser } from '@/lib/server/request';
import { decideTransferAction } from './actions';

export const generateMetadata = titled(
  { en: 'InstaPay payments', ar: 'مدفوعات InstaPay' },
  {
    robots: { index: false, follow: false },
  },
);

const time = (at: number) =>
  inBoth((language) =>
    dateFormat(language, {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Africa/Cairo',
    }).format(at),
  );

const OUTCOME: Record<Transfer['status'], Words> = {
  waiting: { en: 'Waiting', ar: 'قيد الانتظار' },
  approved: { en: 'Approved', ar: 'تم التأكيد' },
  declined: { en: 'Not received', ar: 'لم يصل التحويل' },
  withdrawn: { en: 'Customer said not sent', ar: 'أفاد العميل بأنه لم يُجرِ التحويل' },
};

/** The owner's list of InstaPay transfers. For everyone else this page does not exist. */
export default async function PaymentsPage() {
  const user = await currentUser();
  if (!user) redirect('/sign-in?next=/account/payments');
  if (!mayApprove(user)) notFound();
  const { waiting, done } = await listTransfers((await getPlatform()).db);

  return (
    <div className={styles['studio']}>
      <StudioHeader>
        <AccountMenu />
      </StudioHeader>
      <main className={styles['welcome']}>
        <h1 className={styles['welcomeTitle']}>
          <T en="InstaPay payments" ar="مدفوعات InstaPay" />
        </h1>
        <p className={styles['lead']}>
          {waiting.length === 0 ? (
            <T en="You’re all caught up on transfers." ar="لا توجد تحويلات بانتظار المراجعة." />
          ) : (
            <T
              en="Check that the transfer has reached your bank account before approving it. Approval gives the customer immediate access to their invitation."
              ar="تحقّق من وصول المبلغ إلى حسابك المصرفي قبل تأكيد التحويل. سيتمكّن العميل من فتح دعوته فور التأكيد."
            />
          )}
        </p>
        <ul className={styles['invitationList']}>
          {waiting.map((transfer) => (
            <Item key={transfer.orderId} transfer={transfer} />
          ))}
        </ul>
        {done.length > 0 && (
          <>
            <h2 className={styles['cardTitle']}>
              <T en="Recent" ar="الأحدث" />
            </h2>
            <ul className={styles['invitationList']}>
              {done.map((transfer) => (
                <Item key={transfer.orderId} transfer={transfer} />
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}

function Item({ transfer }: { readonly transfer: Transfer }) {
  const { orderId, sender, email, amount, currency, status, paidOtherwise, claimedAt } = transfer;
  const waiting = status === 'waiting';
  const price = inBoth((language) => money(amount, currency, language));
  return (
    <li className={styles['invitationItem']}>
      <div>
        <p className={styles['invitationNames']}>
          <T en={`${price.en} from`} ar={`${price.ar} من`} /> <bdi>{sender}</bdi>
        </p>
        <p className={styles['invitationMeta']}>
          {!waiting && (
            <span>
              <T {...OUTCOME[status]} />
            </span>
          )}
          <span>
            <T {...time(claimedAt)} />
          </span>
          <span>
            <bdi>{email}</bdi>
          </span>
        </p>
        {paidOtherwise && (
          <p className={styles['hint']}>
            <T
              en="This order was already paid by card. If this transfer also arrived, send it back."
              ar="سُدّد هذا الطلب بالبطاقة. إذا وصل التحويل أيضًا، فأعِد المبلغ المحوّل إلى العميل."
            />
          </p>
        )}
      </div>
      {status !== 'approved' && (waiting || !paidOtherwise) && (
        <form action={decideTransferAction} className={checkout['decide']}>
          <input type="hidden" name="order" value={orderId} />
          {!paidOtherwise && (
            <DecideButton
              decision="approve"
              className={waiting ? styles['primary'] : styles['secondary']}
              label={{
                en: `${waiting ? 'Approve' : 'It arrived: approve'} ${price.en} from ${sender}`,
                ar: `${waiting ? 'أكّد' : 'وصلت: أكّد'} ${price.ar} من ${sender}`,
              }}
            >
              {waiting ? (
                <T en={`Approve ${price.en}`} ar={`أكّد ${price.ar}`} />
              ) : (
                <T en="It arrived: approve" ar="وصلت: أكّد" />
              )}
            </DecideButton>
          )}
          {waiting && (
            <DecideButton
              decision="decline"
              className={styles['secondary']}
              label={{
                en: `${paidOtherwise ? 'Clear' : 'Not received'}: ${price.en} from ${sender}`,
                ar: `${paidOtherwise ? 'أزل' : 'لم تصل'}: ${price.ar} من ${sender}`,
              }}
            >
              {paidOtherwise ? (
                <T en="Clear" ar="أزل" />
              ) : (
                <T en="Not received" ar="لم يصل التحويل" />
              )}
            </DecideButton>
          )}
        </form>
      )}
    </li>
  );
}
