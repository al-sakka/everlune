import Link from 'next/link';
import { ContactLinks } from '@/components/ContactLinks';
import { T } from '@/components/language/LanguageProvider';
import { PolicyPage } from '@/components/PolicyPage';
import { titled } from '@/lib/server/language';
import { NAME_EDIT_DAYS } from '@/lib/editor/edit-rules';
import { PRICE } from '@/lib/pricing';

export const generateMetadata = titled(
  { en: 'Terms', ar: 'الشروط' },
  {
    description: {
      en: 'What your Everlune invitation includes and the terms that apply when you buy one.',
      ar: 'ما تتضمّنه دعوة Everlune والشروط التي توافق عليها عند الشراء.',
    },
  },
);

export default function TermsPage() {
  return (
    <PolicyPage
      title={{ en: 'Terms', ar: 'الشروط' }}
      summary={{
        en: 'What’s included with your invitation and how you can use it.',
        ar: 'ما تتضمّنه دعوتك وكيف يمكنك استخدامها.',
      }}
    >
      <T en={<English />} ar={<Arabic />} />
    </PolicyPage>
  );
}

function English() {
  return (
    <>
      <h2>What you get</h2>
      <p>
        {PRICE.label.en} buys one wedding invitation: any of our designs, one link to share, and a
        guest list that collects replies. If you use a discount code, you pay the price shown at
        checkout.
      </p>

      <h2>Changing your invitation</h2>
      <p>
        One invitation is for one couple and one wedding. Until you publish, you can change
        everything. After that:
      </p>
      <ul>
        <li>Your published link is permanent.</li>
        <li>
          You can correct the couple’s names for {NAME_EDIT_DAYS} days after you first publish. If
          you find a mistake later, write to us by <ContactLinks />.
        </li>
        <li>
          You can change everything else, the date included, until the end of the wedding day shown
          on your invitation. Then editing closes, and your invitation and guest list stay online.
        </li>
      </ul>
      <p>Invitations paid for before these limits began can still be edited without them.</p>

      <h2>How long it stays online</h2>
      <p>
        Your invitation has no end date. If we ever have to close Everlune, we will email you at
        least 30 days before.
      </p>

      <h2>Your words and photos</h2>
      <ul>
        <li>They stay yours. You allow us to store and show them to run your invitation.</li>
        <li>
          Only upload photos you have the right to use, with the agreement of the people in them.
        </li>
        <li>
          Do not use Everlune for anything unlawful, hateful or misleading, or to pretend to be
          someone else. We may take down an invitation that does.
        </li>
        <li>
          We show your invitation in our own ads and social media only if you allow it in the
          editor. It is off unless you turn it on. Turn it off any time, even after the wedding, and
          we stop using your invitation.
        </li>
      </ul>

      <h2>The AI portrait</h2>
      <p>
        AI creates the portrait from your childhood photos, so the likeness will vary. At busy
        times, it may take a few tries.
      </p>

      <h2>The Everlune credit</h2>
      <p>
        A small “Made with Everlune” line appears at the end of your invitation. You can turn it off
        in the editor, under Farewell, then publish again, until editing closes.
      </p>

      <h2>Your account</h2>
      <p>
        You must be at least 18 to buy an invitation. Keep your email and Google account secure,
        because anyone who can use them can edit your invitation.
      </p>

      <h2>If something goes wrong</h2>
      <p>
        We work to keep invitations online, but no website is available every minute. Please check
        your date, time and venue before you share, and keep another way to reach your guests. If we
        fail to deliver what you paid for, our <Link href="/refunds">refund policy</Link> applies.
      </p>

      <h2>Law and changes</h2>
      <p>
        Egyptian law applies to these terms, and nothing here limits your rights as a consumer. If
        we change these terms, the version from the day you paid still covers that invitation.
      </p>
      <p>
        Questions? Write to us by <ContactLinks />.
      </p>
    </>
  );
}

function Arabic() {
  return (
    <>
      <h2>ماذا تتضمّن دعوتك؟</h2>
      <p>
        مقابل {PRICE.label.ar} تحصل على دعوة زفاف واحدة بالتصميم الذي تختاره، ورابط للمشاركة، وقائمة
        تجمع ردود الضيوف. إذا استخدمت رمز خصم، فستدفع السعر المعروض عند الدفع.
      </p>

      <h2>تعديل دعوتك</h2>
      <p>
        كل دعوة مخصّصة لعروسين وحفل زفاف واحد. يمكنك تعديل جميع التفاصيل قبل النشر. وبعد النشر، تسري
        الشروط التالية.
      </p>
      <ul>
        <li>يبقى رابط الدعوة ثابتًا.</li>
        <li>
          يمكنك تصحيح اسمي العروسين خلال {NAME_EDIT_DAYS} أيام من تاريخ النشر الأول. إذا لاحظت خطأ
          بعد ذلك، فتواصل معنا على <ContactLinks />.
        </li>
        <li>
          يمكنك تعديل بقية التفاصيل، بما فيها التاريخ، حتى نهاية يوم الزفاف المحدّد في الدعوة. بعد
          ذلك تنتهي مهلة التعديل وتبقى الدعوة وقائمة الضيوف متاحتين.
        </li>
      </ul>
      <p>إذا دفعت ثمن دعوتك قبل سريان هذه القيود، فيمكنك مواصلة تعديلها دون هذه القيود.</p>

      <h2>كم تبقى الدعوة متاحة؟</h2>
      <p>
        ليس لدعوتك تاريخ انتهاء. إذا اضطررنا يومًا إلى إغلاق Everlune، فسنخطرك عبر البريد الإلكتروني
        قبل الإغلاق بثلاثين يومًا على الأقل.
      </p>

      <h2>نصوصك وصورك</h2>
      <ul>
        <li>تحتفظ بملكية نصوصك وصورك، وتسمح لنا بحفظها وعرضها لتشغيل دعوتك.</li>
        <li>ارفع فقط الصور التي يحقّ لك استخدامها، واحصل على موافقة من يظهرون فيها.</li>
        <li>
          يُحظر استخدام Everlune في أي نشاط مخالف للقانون، أو للتحريض على الكراهية أو التضليل أو
          انتحال شخصية الغير. وقد نحذف أي دعوة تخالف هذه الشروط.
        </li>
        <li>
          لا نعرض دعوتك في إعلاناتنا وصفحاتنا إلا بموافقتك من المحرّر. يكون هذا الخيار معطّلًا تلقائيًا.
          يمكنك سحب موافقتك في أي وقت، حتى بعد الزفاف، وسنتوقّف عندها عن استخدام دعوتك.
        </li>
      </ul>

      <h2>الصورة بالذكاء الاصطناعي</h2>
      <p>
        نستخدم الذكاء الاصطناعي لإنشاء صورة مستوحاة من صورتَي الطفولة، لذا قد تختلف الملامح. وقد
        يتطلّب إنشاء الصورة أكثر من محاولة عند زيادة الطلب.
      </p>

      <h2>اسم Everlune في ختام الدعوة</h2>
      <p>
        يظهر اسم Everlune في سطر صغير في ختام الدعوة. يمكنك إخفاؤه من قسم «الختام» في المحرّر ثم
        إعادة النشر قبل انتهاء مهلة التعديل.
      </p>

      <h2>حسابك</h2>
      <p>
        يجب ألّا يقلّ عمرك عن 18 عامًا لشراء دعوة. حافظ على أمان بريدك الإلكتروني وحساب Google، فمن
        يستطيع الوصول إليهما يمكنه تعديل دعوتك.
      </p>

      <h2>إذا واجهت مشكلة</h2>
      <p>
        نعمل على إبقاء الدعوات متاحة، لكن قد تحدث انقطاعات في الخدمة. تحقّق من التاريخ والوقت والمكان
        قبل إرسال الدعوة، واحتفظ بوسيلة أخرى للتواصل مع ضيوفك. إذا لم نقدّم الخدمة التي دفعت مقابلها،
        فتسري <Link href="/refunds">سياسة الاسترداد</Link>.
      </p>

      <h2>القانون والتغييرات</h2>
      <p>
        تخضع هذه الشروط للقانون المصري وتظلّ حقوقك كمستهلك محفوظة. إذا عدّلنا الشروط، تبقى دعوتك خاضعة
        للنسخة السارية يوم الدفع.
      </p>
      <p>
        هل لديك سؤال؟ راسلنا على <ContactLinks />.
      </p>
    </>
  );
}
