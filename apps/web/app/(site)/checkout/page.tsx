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
import { T } from '@/components/language/LanguageProvider';
import type { Words } from '@/lib/language';
import { cardPayments } from '@/lib/server/checkout';
import { titled } from '@/lib/server/language';
import { ORDER_AMOUNT, ORDER_CURRENCY } from '@/lib/server/payments';
import { currentUser } from '@/lib/server/request';

export const generateMetadata = titled(
  { en: 'Payment', ar: 'الدفع' },
  { robots: { index: false, follow: false } },
);

const INCLUDED: readonly { readonly title: Words; readonly text: Words }[] = [
  {
    title: { en: 'A cinematic love story', ar: 'قصة حب سينمائية' },
    text: {
      en: `Your story unfolds as guests scroll. Edit it as often as you like: names for ${String(NAME_EDIT_DAYS)} days after you publish, the rest until your wedding day.`,
      ar: `تتكشّف حكايتكما كلما مرّر الضيوف الشاشة. عدّلها كما تشاء: الأسماء خلال ${String(NAME_EDIT_DAYS)} أيام من النشر، والباقي حتى يوم الزفاف.`,
    },
  },
  {
    title: { en: 'A journey back to childhood', ar: 'رحلة إلى الطفولة' },
    text: {
      en: 'One AI portrait imagines the two of you as children, side by side.',
      ar: 'صورة بالذكاء الاصطناعي تتخيّلكما طفلين، جنبًا إلى جنب.',
    },
  },
  {
    title: { en: 'Your personal wedding website', ar: 'موقع زفافكما الخاص' },
    text: {
      en: 'Guests reply in the invitation. You see who is coming, who cannot, how many, and every note.',
      ar: 'يرد الضيوف من داخل الدعوة. ترى من سيحضر ومن يعتذر، والعدد، وكل رسالة.',
    },
  },
  {
    title: { en: 'Thoughtful gift ideas', ar: 'أفكار هدايا تناسبكما' },
    text: {
      en: 'Suggestions for your guests, inspired by what you both love.',
      ar: 'اقتراحات لضيوفكم، مستوحاة مما تحبانه.',
    },
  },
  {
    title: { en: 'Every guest, personally invited', ar: 'دعوة خاصة لكل ضيف' },
    text: {
      en: 'An invitation in each guest’s name, with your signature and a photo made just for them.',
      ar: 'دعوة باسم كل ضيف، بتوقيعكما وصورة مصنوعة له وحده.',
    },
  },
  {
    title: { en: 'A link that’s uniquely yours', ar: 'رابط يخصكما وحدكما' },
    text: {
      en: 'One address with your names in it, ready to share on WhatsApp.',
      ar: 'عنوان واحد يحمل اسميكما، جاهز للمشاركة على واتساب.',
    },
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
        <h1 className={styles['welcomeTitle']}>
          <T en="Payment" ar="الدفع" />
        </h1>
        <p className={styles['lead']}>
          <T
            en="One payment, then you fill in your details and get your invitation link."
            ar="دفعة واحدة، ثم تملأ التفاصيل وتحصل على رابط دعوتك."
          />
        </p>

        {payment === 'declined' && (
          <p className={styles['error']} role="alert">
            <T
              en="Your payment did not go through, and you were not charged. Try again or use another card."
              ar="لم تتم عملية الدفع، ولم يُخصم منك شيء. حاول مرة أخرى أو استخدم بطاقة أخرى."
            />
          </p>
        )}

        <Checkout
          item={{ en: 'Everlune wedding invitation', ar: 'دعوة زفاف من Everlune' }}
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
          <T
            en={
              <>
                By paying, you agree to our <Link href="/terms">terms</Link> and{' '}
                <Link href="/refunds">refund policy</Link>.
              </>
            }
            ar={
              <>
                بالدفع، أنت توافق على <Link href="/terms">الشروط</Link> و
                <Link href="/refunds">سياسة الاسترداد</Link>.
              </>
            }
          />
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
          {cardPayments() ? (
            <T
              en="Card payments are processed securely by Paymob. Your card details never reach Everlune."
              ar="تتم معالجة مدفوعات البطاقات بأمان عبر Paymob. بيانات بطاقتك لا تصل إلى Everlune أبدًا."
            />
          ) : (
            <T
              en="You pay in your own banking app. Everlune never sees your bank details."
              ar="تدفع من تطبيق بنكك. لا ترى Everlune بياناتك البنكية أبدًا."
            />
          )}
        </p>
        <p className={styles['note']}>
          <T en="Signed in as" ar="سجّلت الدخول باسم" /> <bdi>{user.email}</bdi>
        </p>
      </main>
    </div>
  );
}
