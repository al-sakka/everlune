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
    title: { en: 'Your story, scene by scene', ar: 'حكايتكما، مشهدًا بعد مشهد' },
    text: {
      en: `Guests scroll through your story at their own pace. After publishing, you can edit your names for ${String(NAME_EDIT_DAYS)} days and the other details through your wedding day.`,
      ar: `يتنقّل ضيوفكما بين المشاهد على مهل. بعد النشر، يمكنكما تصحيح اسميكما خلال ${String(NAME_EDIT_DAYS)} أيام وتعديل بقية التفاصيل حتى نهاية يوم الزفاف.`,
    },
  },
  {
    title: { en: 'A childhood portrait together', ar: 'صورة تجمعكما في الطفولة' },
    text: {
      en: 'AI brings your two childhood photos together in one imagined portrait.',
      ar: 'نستخدم الذكاء الاصطناعي لنتخيّل، من صورتي طفولتكما، كيف كنتما ستبدوان معًا.',
    },
  },
  {
    title: { en: 'Your wedding guest list', ar: 'ضيوف الزفاف وردودهم' },
    text: {
      en: 'As guests reply, you’ll see who’s coming, how many places to plan for and any notes they leave.',
      ar: 'مع كل رد، ستعرفان من سيحضر ومن اعتذر، وعدد الأماكن المطلوبة، وما كتبه ضيوفكما لكما.',
    },
  },
  {
    title: { en: 'Thoughtful gift ideas', ar: 'هدايا تناسب ذوقكما' },
    text: {
      en: 'Suggestions for your guests, inspired by what you both love.',
      ar: 'يجد ضيوفكما أفكارًا لهدايا مستوحاة مما تحبّانه.',
    },
  },
  {
    title: { en: 'Every guest, personally invited', ar: 'دعوة لكل ضيف باسمه' },
    text: {
      en: 'An invitation in each guest’s name, with your signature and a photo made just for them.',
      ar: 'يحصل كل ضيف على دعوة تحمل اسمه وتوقيعكما، وصورة خاصة به.',
    },
  },
  {
    title: { en: 'A link with your names on it', ar: 'رابط يحمل اسميكما' },
    text: {
      en: 'One address with your names in it, ready to share on WhatsApp.',
      ar: 'رابط واحد يحمل اسميكما ويسهل إرساله عبر واتساب.',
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
            en="Pay once, add your wedding details and publish your link when you’re ready."
            ar="ادفع مرة واحدة، وأضف تفاصيل الزفاف، ثم شارك رابط الدعوة حين تكون جاهزًا."
          />
        </p>

        {payment === 'declined' && (
          <p className={styles['error']} role="alert">
            <T
              en="Your payment did not go through, and you were not charged. Try again or use another card."
              ar="لم تكتمل عملية الدفع ولم يُخصم أي مبلغ. حاول مجددًا أو استخدم بطاقة أخرى."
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
                بإتمام الدفع، فإنك توافق على <Link href="/terms">الشروط</Link> و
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
              en="Paymob handles your card payment securely. Everlune never receives your card details."
              ar="تتولى Paymob معالجة الدفع بالبطاقة بأمان. لا تتلقى Everlune بيانات بطاقتك."
            />
          ) : (
            <T
              en="You pay in your own banking app. Everlune never sees your bank details."
              ar="تُجري التحويل من تطبيق البنك، وتبقى بيانات حسابك المصرفي خاصة بك."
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
