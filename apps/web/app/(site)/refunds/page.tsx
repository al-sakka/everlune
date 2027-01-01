import Link from 'next/link';
import { ContactLinks } from '@/components/ContactLinks';
import { T } from '@/components/language/LanguageProvider';
import { PolicyPage } from '@/components/PolicyPage';
import { titled } from '@/lib/server/language';

export const generateMetadata = titled(
  { en: 'Refunds', ar: 'استرداد المبلغ' },
  {
    description: {
      en: 'When you can get a refund and how to request one.',
      ar: 'متى يحقّ لك استرداد المبلغ، وكيف تقدّم طلبك.',
    },
  },
);

export default function RefundsPage() {
  return (
    <PolicyPage
      title={{ en: 'Refunds', ar: 'استرداد المبلغ' }}
      summary={{
        en: 'Changed your mind? You can request a full refund within 7 days of payment if you haven’t published your invitation.',
        ar: 'غيّرت رأيك؟ إذا لم تنشر دعوتك بعد، يمكنك طلب استرداد المبلغ كاملًا خلال 7 أيام من الدفع.',
      }}
    >
      <T en={<English />} ar={<Arabic />} />
    </PolicyPage>
  );
}

function English() {
  return (
    <>
      <h2>When you qualify for a full refund</h2>
      <ul>
        <li>You ask within 7 days of paying and have not published your invitation.</li>
        <li>
          Something on our side stops your invitation from working and we cannot fix it, whether or
          not you have published.
        </li>
        <li>You were charged twice for the same invitation.</li>
      </ul>

      <h2>After you publish</h2>
      <p>
        Once your invitation is published, it has been delivered, so we do not refund a change of
        mind. You can still edit it, as our <Link href="/terms">terms</Link> describe.
      </p>
      <p>
        The AI portrait resembles your childhood photos but is not an exact likeness. If you do not
        like it, you can try other photos or leave it out.
      </p>

      <h2>How to request a refund</h2>
      <p>
        Write to us by <ContactLinks />, using your account email address. We’ll refund your card or
        return the transfer through InstaPay, depending on how you paid. Your bank determines when
        the money appears.
      </p>
      <p>After a refund, we may close the invitation and its link.</p>

      <h2>Your rights</h2>
      <p>This policy does not limit any right you have under Egyptian consumer protection law.</p>
    </>
  );
}

function Arabic() {
  return (
    <>
      <h2>متى يحقّ لك استرداد المبلغ كاملًا؟</h2>
      <ul>
        <li>إذا طلبت الاسترداد خلال 7 أيام من الدفع وقبل نشر دعوتك.</li>
        <li>
          إذا تعذّر استخدام دعوتك بسبب مشكلة من جانبنا لم نتمكّن من إصلاحها، سواء نشرت الدعوة أم لم
          تنشرها.
        </li>
        <li>إذا خُصمت منك تكلفة الدعوة نفسها مرتين.</li>
      </ul>

      <h2>بعد نشر الدعوة</h2>
      <p>
        نعدّ الدعوة مُسلّمة عند نشرها. بعد ذلك، لا يكفي تغيير الرأي لطلب استرداد المبلغ. يظل بإمكانك
        تعديل دعوتك وفقًا لما توضّحه <Link href="/terms">الشروط</Link>.
      </p>
      <p>
        تستند الصورة التي ينشئها الذكاء الاصطناعي إلى صورتَي طفولتكما، وقد تختلف الملامح. إذا لم
        تعجبكما النتيجة، يمكنكما تجربة صورتين أخريين أو نشر الدعوة من دونها.
      </p>

      <h2>كيف تطلب استرداد المبلغ؟</h2>
      <p>
        راسلنا على <ContactLinks />، واذكر البريد الإلكتروني المرتبط بحسابك. نعيد المبلغ بطريقة
        الدفع نفسها، إلى بطاقتك أو عبر InstaPay. ويحدّد البنك موعد ظهور المبلغ في حسابك.
      </p>
      <p>بعد ردّ المبلغ، قد نلغي الدعوة ونعطّل رابطها.</p>

      <h2>حقوقك</h2>
      <p>تظلّ جميع حقوقك بموجب قانون حماية المستهلك المصري محفوظة.</p>
    </>
  );
}
