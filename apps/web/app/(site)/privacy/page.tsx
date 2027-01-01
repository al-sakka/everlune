import { ContactLinks } from '@/components/ContactLinks';
import { T } from '@/components/language/LanguageProvider';
import { PolicyPage } from '@/components/PolicyPage';
import { titled } from '@/lib/server/language';

export const generateMetadata = titled(
  { en: 'Privacy', ar: 'الخصوصية' },
  {
    description: {
      en: 'What Everlune keeps about couples and their guests, and how to have it deleted.',
      ar: 'ما تحتفظ به Everlune عن العروسين وضيوفهما، وكيف تطلب حذفه.',
    },
  },
);

export default function PrivacyPage() {
  return (
    <PolicyPage
      title={{ en: 'Privacy', ar: 'الخصوصية' }}
      summary={{
        en: 'We keep only what your invitation needs. We never sell it, and we delete it when you ask.',
        ar: 'نحتفظ بما تحتاجه دعوتك فقط. لا نبيعه أبدًا، ونحذفه متى طلبت.',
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
          Your orders: the amount, the date, any discount code and where you heard about us. If you
          pay by InstaPay, also the name you tell us you paid from. Paymob handles your card
          details. They never reach us.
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
        <li>Google signs you in, if you choose to.</li>
        <li>
          Resend delivers the sign-in codes, the one welcome email and messages about an InstaPay
          payment, and receives your email address for it.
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

      <h2>How long we keep it, and your choices</h2>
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
      <h2>ما نحتفظ به عن العروسين</h2>
      <ul>
        <li>بريدك الإلكتروني، واسمك إن سجّلت الدخول عبر Google.</li>
        <li>ما تكتبه في دعوتك، والصور التي ترفعها.</li>
        <li>
          طلباتك: المبلغ والتاريخ وكود الخصم إن وُجد، وكيف عرفتنا. وإن دفعت عبر InstaPay، نحتفظ أيضًا
          بالاسم الذي تخبرنا أنك دفعت منه. أما بيانات بطاقتك فتتولاها Paymob ولا تصل إلينا أبدًا.
        </li>
      </ul>

      <h2>صور الطفولة</h2>
      <p>
        إن أضفت صور الطفولة، فلا نستخدمها إلا لإنشاء صورتكما المشتركة، وبعد أن تؤكد موافقتكما معًا.
        يُنشئ الصورة نموذج ذكاء اصطناعي تشغّله Cloudflare. تبقى الصور الأصلية خاصة ولا تظهر في دعوتك
        أبدًا، أما الصورة النهائية فتظهر فيها.
      </p>

      <h2>إعلاناتنا وحساباتنا على وسائل التواصل</h2>
      <p>
        إن سمحت بذلك في المحرر، فقد نعرض دعوتك، بما فيها اسماكما وحكايتكما وصوركما والصورة النهائية،
        في إعلانات Everlune وحساباتها على وسائل التواصل. لا نعرض قائمة ضيوفك ولا صور الطفولة الأصلية
        أبدًا. يمكنك إيقاف ذلك متى شئت، فنتوقف عن استخدام دعوتك. أما النسخ التي شاركها آخرون من قبل
        فليست تحت سيطرتنا.
      </p>

      <h2>ما نحتفظ به عن الضيوف</h2>
      <p>
        عندما يرد الضيف، نحتفظ باسمه، وهل سيحضر، وعدد من يرد عنهم، ورقم الهاتف والملاحظة إن أضافهما.
        يستطيع العروسان الاطلاع على هذه الردود وتصديرها. ولا نستخدمها في التسويق.
      </p>
      <p>
        عندما ينشئ العروسان دعوة باسم ضيف، نحتفظ باسمه والصورة التي أُنشئت به وتوقيع العروسين. يستطيع
        كل من لديه ذلك الرابط رؤيتها. وحذف الدعوة يحذف الاسم والصورة.
      </p>

      <h2>أفكار الهدايا</h2>
      <p>
        إن عرض العروسان أفكار هدايا، يكتبها نموذج ذكاء اصطناعي تشغّله Cloudflare مما أخبرنا به
        العروسان عما يحبان. نرسل إليه تلك الإجابات، ولمن الهدية، وحجمها، والمنطقة الزمنية للمكان، من
        دون اسمي العروسين أو أي شيء عن الضيف. ولا نحتفظ بما طلبه الضيف.
      </p>

      <h2>من يستطيع رؤية الدعوة</h2>
      <p>
        يستطيع كل من لديه الرابط فتح الدعوة المنشورة. نطلب من محركات البحث ألا تعرض الدعوات، لكن
        الرابط قد يُعاد إرساله، فلا تكتب فيها ما لا تريد أن ينتشر.
      </p>

      <h2>من يساعدنا في تشغيل Everlune</h2>
      <ul>
        <li>تستضيف Cloudflare الموقع والبيانات والصور، وتشغّل نماذج الذكاء الاصطناعي.</li>
        <li>تتولى Google تسجيل دخولك، إن اخترت ذلك.</li>
        <li>
          ترسل Resend رموز الدخول ورسالة ترحيب واحدة والرسائل الخاصة بدفعات InstaPay، ويصلها بريدك
          الإلكتروني لهذا الغرض.
        </li>
        <li>تستقبل Paymob المدفوعات بالبطاقة، ويصلها اسمك وبريدك الإلكتروني لهذا الغرض.</li>
      </ul>
      <p>قد تعالج هذه الشركات البيانات خارج مصر.</p>

      <h2>ملفات تعريف الارتباط وعدد الزيارات</h2>
      <p>
        نستخدم ملفات تعريف الارتباط لإبقائك مسجّل الدخول، وللتعرف على جهاز طلبت منا أن نتذكره عند
        الدخول (لمدة 90 يومًا)، ولتذكّر اللغة والتصميم اللذين اخترتهما، وكود الخصم في رابطك، والرابط
        أو الموقع الذي أتى بك إلينا. نعدّ زوار صفحاتنا الرئيسية من دون تسجيل هويتهم. ولا نستخدم ملفات
        تعريف ارتباط إعلانية. وتتذكر الدعوة على جهاز الضيف نفسه أنها فُتحت، واختياره للموسيقى، ورده.
      </p>
      <p>
        لمنع إساءة الاستخدام، نحتفظ لفترة وجيزة بمعلومات تقنية مثل عنوان الإنترنت، ونحذفها بانتظام.
      </p>

      <h2>مدة الاحتفاظ وخياراتك</h2>
      <p>
        نحتفظ بحسابك ودعوتك إلى أن تطلب منا حذفهما. بعد ذلك لا نحتفظ إلا بصيغة مشفّرة من بريدك
        الإلكتروني، حتى لا نرسل رسالة الترحيب مرتين. يمكنك طلب نسخة من بياناتك أو تصحيحها أو حذفها
        عبر <ContactLinks />. اكتب إلينا من البريد الإلكتروني لحسابك حتى نتأكد أنه أنت. ننجز طلبك
        خلال 30 يومًا. وقد نحتفظ بسجل الدفع إن ألزمنا القانون بذلك.
      </p>
      <p>يستطيع الضيوف أن يطلبوا من العروسين حذف ردهم، أو أن يطلبوا ذلك منا بالطريقة نفسها.</p>
    </>
  );
}
