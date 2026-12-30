import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { AccountMenu } from '@/components/AccountMenu';
import { DecideButton } from '@/components/checkout/DecideButton';
import checkout from '@/components/checkout/Checkout.module.css';
import { StudioHeader } from '@/components/checkout/StudioHeader';
import styles from '@/components/editor/Editor.module.css';
import { money } from '@/lib/money';
import { listTransfers, mayApprove, type Transfer } from '@/lib/server/instapay';
import { getPlatform } from '@/lib/server/platform';
import { currentUser } from '@/lib/server/request';
import { decideTransferAction } from './actions';

export const metadata: Metadata = {
  title: 'InstaPay payments',
  robots: { index: false, follow: false },
};

const time = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: 'Africa/Cairo',
});

const OUTCOME: Record<Transfer['status'], string> = {
  waiting: 'Waiting',
  approved: 'Approved',
  declined: 'Not received',
  withdrawn: 'Customer said not sent',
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
        <h1 className={styles['welcomeTitle']}>InstaPay payments</h1>
        <p className={styles['lead']}>
          {waiting.length === 0
            ? 'Nothing to check right now.'
            : 'Approve a payment once you see the money in your bank account. The customer’s invitation opens at once.'}
        </p>
        <ul className={styles['invitationList']}>
          {waiting.map((transfer) => (
            <Item key={transfer.orderId} transfer={transfer} />
          ))}
        </ul>
        {done.length > 0 && (
          <>
            <h2 className={styles['cardTitle']}>Recent</h2>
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
  const price = money(amount, currency);
  return (
    <li className={styles['invitationItem']}>
      <div>
        <p className={styles['invitationNames']}>
          {price} from <bdi>{sender}</bdi>
        </p>
        <p className={styles['invitationMeta']}>
          {!waiting && <span>{OUTCOME[status]}</span>}
          <span>{time.format(claimedAt)}</span>
          <span>{email}</span>
        </p>
        {paidOtherwise && (
          <p className={styles['hint']}>
            This order was already paid by card. If this transfer also arrived, send it back.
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
              label={`${waiting ? 'Approve' : 'It arrived: approve'} ${price} from ${sender}`}
            >
              {waiting ? `Approve ${price}` : 'It arrived: approve'}
            </DecideButton>
          )}
          {waiting && (
            <DecideButton
              decision="decline"
              className={styles['secondary']}
              label={`${paidOtherwise ? 'Clear' : 'Not received'}: ${price} from ${sender}`}
            >
              {paidOtherwise ? 'Clear' : 'Not received'}
            </DecideButton>
          )}
        </form>
      )}
    </li>
  );
}
