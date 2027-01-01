import { ContactLinks } from '@/components/ContactLinks';
import { T } from '@/components/language/LanguageProvider';
import { PolicyPage } from '@/components/PolicyPage';
import { titled } from '@/lib/server/language';

export const generateMetadata = titled(
  { en: 'Privacy', ar: 'الخصوصية' },
  {
    description: {
      en: 'How we handle information about couples and guests, and how to request deletion.',
      ar: 'البيانات التي نحتفظ بها عنكما وعن ضيوفكما، وكيفية طلب حذفها.',
    },
  },
);

export default function PrivacyPage() {
  return (
    <PolicyPage
      title={{ en: 'Privacy', ar: 'الخصوصية' }}
      summary={{
        en: 'We keep the information we need to run your invitation. We never sell it. You can ask us to delete it.',
        ar: 'نحتفظ بالبيانات اللازمة لتشغيل دعوتكما. لا نبيع هذه البيانات، ويمكنكما طلب حذفها.',
      }}
    >
      <T en={<English />} ar={<Arabic />} />
    </PolicyPage>
  );
}

function English() {
  return (
    <>
      <h2>What we keep about couples</h2>
      <ul>
        <li>Your email address, and your name if you sign in with Google.</li>
        <li>What you write in your invitation, and the photos you upload.</li>
        <li>
          We keep the amount and date of each order, any discount code and how you found us. For
          InstaPay, we also keep the sender name you give us. Paymob handles card details directly.
          Everlune never receives them.
        </li>
      </ul>

      <h2>Childhood photos</h2>
      <p>
        If you add childhood photos, we use them only to create your portrait, and only after you
        confirm that you both agree. An AI model run by Cloudflare makes the portrait. The original
        photos stay private and never appear in your invitation. The finished portrait does.
      </p>

      <h2>Our ads and social media</h2>
      <p>
        If you allow it in the editor, we may show your invitation, with your names, story, photos
        and finished portrait, in Everlune’s own ads and social media. We never show your guest list
        or your original childhood photos. You can turn it off any time, and we then stop using your
        invitation. Copies that other people have already shared are outside our control.
      </p>

      <h2>What we keep about guests</h2>
      <p>
        When a guest replies, we keep their name, whether they are coming, how many people they
        reply for, and the phone number and note if they add them. The couple can see and export
        these replies. We do not use them for marketing.
      </p>
      <p>
        When a couple makes a personal invitation, we keep the guest’s name, the photo made with it
        and the couple’s signature. Anyone with that link can see them. Removing the invitation
        deletes the name and the photo.
      </p>

      <h2>Gift ideas</h2>
      <p>
        If a couple offers gift ideas, an AI model run by Cloudflare writes them from what the
        couple told us they love. We send it those answers, who the gift is for, the size of gift
        and the time zone of the venue, but not the couple’s names or anything about the guest. We
        do not keep what a guest asked for.
      </p>

      <h2>Who can see an invitation</h2>
      <p>
        Anyone with the link can open a published invitation. We ask search engines not to list
        invitations, but a link can be forwarded, so leave out anything you would not want shared.
      </p>

      <h2>Who helps us run Everlune</h2>
      <ul>
        <li>Cloudflare hosts the website, the data and the photos, and runs the AI models.</li>
        <li>Google handles sign-in if you choose that option.</li>
        <li>
          We share your email address with Resend so it can deliver sign-in codes, a single welcome
          email and updates about InstaPay payments.
        </li>
        <li>Paymob takes card payments, and receives your name and email address for them.</li>
      </ul>
      <p>These companies may process data outside Egypt.</p>

      <h2>Cookies and visit counts</h2>
      <p>
        We use cookies to keep you signed in, to recognise a device you asked us to remember for
        signing in (for 90 days), and to remember the language and the design you chose, the
        discount code in your link and which link or website brought you here. We count how many
        people visit our main pages, without recording who they are. We have no advertising cookies.
        An invitation also remembers on the guest’s own device that it was opened, their music
        choice and their reply.
      </p>
      <p>
        To stop abuse, we briefly keep technical information such as an internet address, and clear
        it regularly.
      </p>

      <h2>How long we keep your data</h2>
      <p>
        We keep your account and invitation until you ask us to delete them. After that we keep only
        a scrambled form of your email address, so that we never send the welcome email twice. You
        can ask for a copy of your data, a correction or deletion by <ContactLinks />. Please write
        from the email address of your account, so we know it is you. We will finish within 30 days.
        We may keep the payment record if the law requires it.
      </p>
      <p>Guests can ask the couple to delete a reply, or ask us in the same way.</p>
    </>
  );
}

function Arabic() {
  return (
    <>
      <h2>بيانات العروسين التي نحتفظ بها</h2>
      <ul>
        <li>بريدك الإلكتروني، واسمك إذا سجّلت الدخول باستخدام حساب Google.</li>
        <li>النصوص والصور التي تضيفها إلى الدعوة.</li>
        <li>
          نسجّل مبلغ كل طلب وتاريخه، وأي رمز خصم استخدمته، وكيف تعرّفت إلينا. عند الدفع عبر InstaPay،
          نحتفظ أيضًا بالاسم الذي أدخلته لصاحب الحساب المُرسِل. تتولى Paymob معالجة بيانات بطاقتك، ولا
          تصلنا هذه البيانات.
        </li>
      </ul>

      <h2>صور الطفولة</h2>
      <p>
        إذا أضفتما صورتَي طفولتكما، نستخدمهما بموافقتكما معًا لإنشاء صورة تجمعكما. يتولّى نموذج ذكاء
        اصطناعي من Cloudflare إنشاء الصورة. تبقى الصورتان الأصليتان خاصّتين، ولا تظهر في الدعوة إلا
        الصورة النهائية.
      </p>

      <h2>إعلاناتنا وصفحاتنا على مواقع التواصل الاجتماعي</h2>
      <p>
        إذا وافقتما من محرّر الدعوة، فقد نعرض دعوتكما باسميكما وحكايتكما وصوركما، بما فيها الصورة
        النهائية، في إعلانات Everlune وصفحاتها. لا نعرض قائمة الضيوف أو صور الطفولة الأصلية. يمكنكما
        سحب موافقتكما في أي وقت، وعندها نتوقّف عن استخدام الدعوة. لا نتحكّم في النسخ التي شاركها آخرون
        بالفعل.
      </p>

      <h2>بيانات الضيوف التي نحتفظ بها</h2>
      <p>
        عند الرد، نسجّل اسم الضيف وتأكيد حضوره أو اعتذاره وعدد الأشخاص المشمولين بردّه. وإذا أضاف رقم
        هاتف أو رسالة، نحفظهما مع الرد. يمكن للعروسين الاطّلاع على الردود وتنزيل نسخة منها. لا نستخدم
        هذه البيانات لأغراض تسويقية.
      </p>
      <p>
        عند إنشاء دعوة باسم ضيف، نحفظ اسمه والصورة الخاصة به وتوقيع العروسين. ويمكن لكل من لديه
        الرابط الاطّلاع عليها. عند حذف الدعوة الشخصية، يُحذف اسم الضيف وصورته.
      </p>

      <h2>أفكار الهدايا</h2>
      <p>
        إذا فعّل العروسان أفكار الهدايا، يقترح نموذج ذكاء اصطناعي من Cloudflare هدايا تناسب
        تفضيلاتهما. نرسل إليه إجاباتهما وفئة الهدية ولمن ستُقدّم والمنطقة الزمنية لمكان الزفاف. لا
        نرسل اسمي العروسين أو أي بيانات عن الضيف، ولا نحتفظ بطلبه.
      </p>

      <h2>من يمكنه الاطّلاع على الدعوة؟</h2>
      <p>
        بعد النشر، يمكن لكل من لديه رابط الدعوة فتحها. نطلب من محرّكات البحث عدم فهرسة الدعوات، لكن
        يمكن لمن يتلقّى الرابط مشاركته مع غيره. اختارا التفاصيل التي ترتاحان إلى مشاركتها.
      </p>

      <h2>من يساعدنا في تشغيل Everlune؟</h2>
      <ul>
        <li>تستضيف Cloudflare الموقع والبيانات والصور، وتشغّل نماذج الذكاء الاصطناعي.</li>
        <li>إذا اخترت تسجيل الدخول بحساب Google، تتولى Google التحقّق من هويتك.</li>
        <li>
          نشارك بريدك الإلكتروني مع Resend لإرسال رموز الدخول ورسالة ترحيب واحدة وأي تحديثات تخصّ
          دفعتك عبر InstaPay.
        </li>
        <li>تتولى Paymob معالجة مدفوعات البطاقات. نزوّدها باسمك وبريدك الإلكتروني لإتمام الدفع.</li>
      </ul>
      <p>قد تعالج هذه الشركات البيانات خارج مصر.</p>

      <h2>ملفات تعريف الارتباط وعدد الزيارات</h2>
      <p>
        نستخدم ملفات تعريف الارتباط لإبقائك مسجّل الدخول وتذكّر جهازك لمدة 90 يومًا إذا طلبت ذلك.
        ونتذكّر اللغة والتصميم اللذين اخترتهما، وأي رمز خصم في الرابط، والرابط أو الموقع الذي أحالك
        إلينا. نحصي زيارات الصفحات الرئيسية دون تسجيل هوية الزوّار، ولا نستخدم ملفات تعريف ارتباط
        إعلانية. وتُحفظ على جهاز الضيف حالة فتح الدعوة وتفضيلات الموسيقى وردّ الضيف.
      </p>
      <p>
        لمنع إساءة الاستخدام، نحتفظ لفترة قصيرة ببيانات تقنية مثل عنوان الإنترنت، ونحذفها بانتظام.
      </p>

      <h2>كم نحتفظ ببياناتك؟</h2>
      <p>
        نحتفظ بحسابك ودعوتك حتى تطلب حذفهما. بعد الحذف، نحتفظ فقط ببصمة رقمية لبريدك الإلكتروني
        لتجنّب إرسال رسالة الترحيب مرتين. لطلب نسخة من بياناتك أو تصحيحها أو حذفها، راسلنا على{' '}
        <ContactLinks />. أرسل الطلب من بريد حسابك لنتمكّن من التحقّق من هويتك. سننفّذ طلبك خلال 30
        يومًا، وقد نحتفظ بسجل الدفع إذا ألزمنا القانون بذلك.
      </p>
      <p>إذا كنت ضيفًا، فيمكنك أن تطلب من العروسين حذف ردّك أو أن تراسلنا بالطريقة نفسها.</p>
    </>
  );
}
