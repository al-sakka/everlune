import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import styles from '@/components/editor/Editor.module.css';
import checkout from '@/components/checkout/Checkout.module.css';
import { Checkout } from '@/components/checkout/Checkout';
import { Progress } from '@/components/checkout/Progress';
import { StudioHeader } from '@/components/checkout/StudioHeader';
import { Track } from '@/components/Track';
import { ORDER_AMOUNT, ORDER_CURRENCY } from '@/lib/server/payments';
import { currentUser } from '@/lib/server/request';

export const metadata: Metadata = {
  title: 'Payment',
  robots: { index: false, follow: false },
};

const INCLUDED = [
  'A cinematic, scroll-told invitation: seven designs, each in light and dark',
  'An AI portrait of the two of you as children',
  'Your own link to share on WhatsApp, with RSVP',
  'Edit everything, any time, even after you share it',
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
        <Link href="/account" className={`${styles['account']} ${styles['accountIcon']}`}>
          <svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16">
            <circle cx="10" cy="7" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path
              d="M3.5 17c1.2-3 3.6-4.5 6.5-4.5s5.3 1.5 6.5 4.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <span className={styles['accountLabel']}>My invitations</span>
        </Link>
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
          Payments are processed securely by Paymob. Your card details never reach Everlune.
        </p>
        <p className={styles['note']}>Signed in as {user.email}</p>
      </main>
    </div>
  );
}
