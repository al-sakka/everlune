import Link from 'next/link';
import { ContactLinks } from '@/components/ContactLinks';
import { T } from '@/components/language/LanguageProvider';
import { PolicyPage } from '@/components/PolicyPage';
import { titled } from '@/lib/server/language';

export const generateMetadata = titled(
  { en: 'Refunds', ar: 'الاسترداد' },
  {
    description: {
      en: 'When Everlune gives your money back, and how to ask.',
      ar: 'متى تعيد Everlune أموالك، وكيف تطلب ذلك.',
    },
  },
);

export default function RefundsPage() {
  return (
    <PolicyPage
      title={{ en: 'Refunds', ar: 'الاسترداد' }}
      summary={{
        en: 'Changed your mind before publishing? You have 7 days to get all your money back.',
        ar: 'غيّرت رأيك قبل النشر؟ لديك 7 أيام لاسترداد المبلغ كاملًا.',
      }}
    >
      <T en={<English />} ar={<Arabic />} />
    </PolicyPage>
  );
}

function English() {
  return (
    <>
      <h2>You get a full refund if</h2>
      <ul>
        <li>You ask within 7 days of paying and have not published your invitation.</li>
        <li>
          Something on our side stops your invitation from working and we cannot fix it, whether or
          not you have published.
        </li>
        <li>You were charged twice for the same invitation.</li>
      </ul>

      <h2>When we cannot refund</h2>
      <p>
        Once your invitation is published, it has been delivered, so we do not refund a change of
        mind. You can still edit it, as our <Link href="/terms">terms</Link> describe.
      </p>
      <p>
        The AI portrait resembles your childhood photos but is not an exact likeness. If you do not
        like it, you can try other photos or leave it out.
      </p>

      <h2>How to ask</h2>
      <p>
        Write to us by <ContactLinks />, with the email address of your account. We return the money
        the way you paid: to your card, or by InstaPay. Your bank decides how long it takes to
        appear.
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
      <h2>تسترد المبلغ كاملًا إذا</h2>
      <ul>
        <li>طلبت ذلك خلال 7 أيام من الدفع ولم تنشر دعوتك بعد.</li>
        <li>تعطّلت دعوتك بسبب خلل من جانبنا ولم نستطع إصلاحه، سواء نشرتها أم لا.</li>
        <li>دفعت مرتين ثمن الدعوة نفسها.</li>
      </ul>

      <h2>متى لا يمكننا رد المبلغ</h2>
      <p>
        بمجرد نشر دعوتك تكون قد سُلّمت إليك، لذلك لا نرد المبلغ لتغيير الرأي. ويظل بإمكانك تعديلها كما
        توضح <Link href="/terms">الشروط</Link>.
      </p>
      <p>
        الصورة التي ينشئها الذكاء الاصطناعي تشبه صور طفولتكما ولا تطابقها تمامًا. إن لم تعجبك، يمكنك
        تجربة صور أخرى أو الاستغناء عنها.
      </p>

      <h2>كيف تطلب الاسترداد</h2>
      <p>
        راسلنا عبر <ContactLinks />، مع ذكر البريد الإلكتروني لحسابك. نعيد المبلغ بالطريقة التي دفعت
        بها: إلى بطاقتك، أو عبر InstaPay. ويحدد البنك المدة التي يستغرقها ظهوره.
      </p>
      <p>بعد الاسترداد، قد نغلق الدعوة ورابطها.</p>

      <h2>حقوقك</h2>
      <p>لا تحد هذه السياسة من أي حق لك بموجب قانون حماية المستهلك المصري.</p>
    </>
  );
}
