import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import styles from '@/components/editor/Editor.module.css';
import checkout from '@/components/checkout/Checkout.module.css';
import { Checkout } from '@/components/checkout/Checkout';
import { Progress } from '@/components/checkout/Progress';
import { StudioHeader } from '@/components/checkout/StudioHeader';
import { AccountMenu } from '@/components/AccountMenu';
import { Track } from '@/components/Track';
import { NAME_EDIT_DAYS } from '@/lib/editor/edit-rules';
import { cardPayments } from '@/lib/server/checkout';
import { ORDER_AMOUNT, ORDER_CURRENCY } from '@/lib/server/payments';
import { currentUser } from '@/lib/server/request';

export const metadata: Metadata = {
  title: 'Payment',
  robots: { index: false, follow: false },
};

const INCLUDED = [
  {
    title: 'A cinematic love story',
    text: `Your story unfolds as guests scroll. Edit it as often as you like: names for ${String(NAME_EDIT_DAYS)} days after you publish, the rest until your wedding day.`,
  },
  {
    title: 'A journey back to childhood',
    text: 'One AI portrait imagines the two of you as children, side by side.',
  },
  {
    title: 'Your personal wedding website',
    text: 'Guests reply in the invitation. You see who is coming, who cannot, how many, and every note.',
  },
  {
    title: 'Thoughtful gift ideas',
    text: 'Suggestions for your guests, inspired by what you both love.',
  },
  {
    title: 'Every guest, personally invited',
    text: 'An invitation in each guest’s name, with your signature and a photo made just for them.',
  },
  {
    title: 'A link that’s uniquely yours',
    text: 'One address with your names in it, ready to share on WhatsApp.',
  },
];

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ payment?: string }>;
}) {
  const [{ payment }, user] = await Promise.all([searchParams, currentUser()]);
  if (!user) redirect('/sign-in?next=/checkout');

  return (
    <div className={styles['studio']}>
      <StudioHeader>
        <AccountMenu />
      </StudioHeader>
      <main className={`${styles['welcome']} ${checkout['page']}`}>
        <Track step="checkout" />
        <Progress current={1} />
        <h1 className={styles['welcomeTitle']}>Payment</h1>
        <p className={styles['lead']}>
          One payment, then you fill in your details and get your invitation link.
        </p>

        {payment === 'declined' && (
          <p className={styles['error']} role="alert">
            Your payment did not go through, and you were not charged. Try again or use another
            card.
          </p>
        )}

        <Checkout
          item="Everlune wedding invitation"
          included={INCLUDED}
          listPrice={{
            list: ORDER_AMOUNT,
            total: ORDER_AMOUNT,
            currency: ORDER_CURRENCY,
            referral: null,
          }}
          email={user.email}
        />

        <p className={styles['hint']}>
          By paying, you agree to our <Link href="/terms">terms</Link> and{' '}
          <Link href="/refunds">refund policy</Link>.
        </p>

        <p className={checkout['secure']}>
          <svg aria-hidden="true" viewBox="0 0 20 20" width="14" height="14">
            <path
              d="M6 9V6.5a4 4 0 0 1 8 0V9M5 9h10v8H5z"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          {cardPayments()
            ? 'Card payments are processed securely by Paymob. Your card details never reach Everlune.'
            : 'You pay in your own banking app. Everlune never sees your bank details.'}
        </p>
        <p className={styles['note']}>Signed in as {user.email}</p>
      </main>
    </div>
  );
}
