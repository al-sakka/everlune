import Link from 'next/link';
import { Brand } from '@/components/Brand';
import styles from '@/components/editor/Editor.module.css';
import { RememberLook } from '@/components/editor/RememberLook';
import { SignInLink } from '@/components/checkout/SignInLink';
import { SignedOutToast } from '@/components/SignedOutToast';
import { AccountMenu } from '@/components/AccountMenu';
import { LanguageSwitch } from '@/components/language/LanguageSwitch';
import { T } from '@/components/language/LanguageProvider';
import { Track } from '@/components/Track';
import { readDraft } from '@/lib/editor/draft';
import { NAME_EDIT_DAYS } from '@/lib/editor/edit-rules';
import { coupleNames } from '@/lib/editor/to-invitation';
import { inBoth, type Words } from '@/lib/language';
import { PRICE } from '@/lib/pricing';
import { listInvitations } from '@/lib/server/invitations';
import { titled } from '@/lib/server/language';
import { getPlatform } from '@/lib/server/platform';
import { currentUser } from '@/lib/server/request';
import { MOOD_LABELS, parseLook, templateInfo } from '@/lib/showcase-templates';

export const generateMetadata = titled(
  { en: 'Create your invitation', ar: 'أنشئ دعوتك' },
  {
    description: {
      en: 'Turn your story and favourite photos into a wedding invitation your guests can explore.',
      ar: 'اجعلا حكايتكما وصوركما المفضّلة جزءًا من دعوة زفافكما.',
    },
  },
);

const NEEDS: readonly { readonly title: Words; readonly text: Words }[] = [
  {
    title: { en: 'Your names and wedding details', ar: 'اسماكما وتفاصيل الزفاف' },
    text: {
      en: 'Date, time and venue, with a map link if you have one.',
      ar: 'تاريخ الزفاف ووقته ومكانه، ورابط الخريطة إن توفّر.',
    },
  },
  {
    title: { en: 'A few photos', ar: 'صوركما المفضّلة' },
    text: {
      en: 'A photo together, one of each of you and a few favourites for your gallery.',
      ar: 'صورة تجمعكما، وصورة لكلّ منكما، وبعض الصور التي تحبّانها للألبوم.',
    },
  },
  {
    title: { en: 'Your story', ar: 'حكايتكما' },
    text: {
      en: 'Tell us how you met and choose a childhood photo of each of you.',
      ar: 'احكيا كيف التقيتما، واختارا صورة من طفولة كلّ منكما.',
    },
  },
];

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{
    template?: string | string[];
    mode?: string | string[];
    'signed-out'?: string;
  }>;
}) {
  const [{ template, mode, 'signed-out': signedOut }, user] = await Promise.all([
    searchParams,
    currentUser(),
  ]);
  // Coming from an example: the invitation starts in that design.
  const look = parseLook(template, mode);
  // A paid invitation that is not live yet: offer to continue it.
  const existing = user
    ? (await listInvitations((await getPlatform()).db, user.id)).find((item) => !item.publishedAt)
    : undefined;
  const names = existing ? coupleNames(readDraft(existing.draft)) : '';
  const context = look
    ? inBoth((language) => {
        const mood = MOOD_LABELS[look.mood][language].toLowerCase();
        return `${templateInfo(look.template).name[language]}${language === 'ar' ? '،' : ','} ${mood}`;
      })
    : { en: 'Seven designs', ar: 'سبعة تصاميم' };
  // Signed out, Begin goes to sign-in first; then (or when signed in) to the payment.
  const begin = user ? '/checkout' : '/sign-in?next=/checkout';

  return (
    <div className={styles['studio']}>
      <header className={styles['header']} data-glide="header">
        <Brand />
        <span className={styles['headerTitle']} />
        <LanguageSwitch glide />
        {user ? <AccountMenu /> : <SignInLink />}
      </header>
      <main className={styles['welcome']}>
        <div className={styles['moon']} aria-hidden="true" />
        <Track step="create" />
        {signedOut && !user && <SignedOutToast />}
        {look && <RememberLook look={look} />}
        <h1 className={styles['welcomeTitle']}>
          <T en="Let’s make it yours" ar="هل نبدأ دعوة زفافكما؟" />
        </h1>
        <p className={styles['lead']}>
          <T
            en="Sign in and pay once, then set aside about ten minutes for your details. We save as you go, so you can come back whenever you like."
            ar="سجّل الدخول وادفع مرة واحدة. يستغرق إدخال التفاصيل نحو عشر دقائق، ونحفظ كل خطوة تلقائيًا لتعود إليها متى شئت."
          />
        </p>
        <p className={styles['context']}>
          <T {...context} /> · <T {...PRICE.label} />
        </p>
        {existing ? (
          <div className={styles['resume']}>
            <p className={styles['hint']}>
              <T
                en={
                  <>
                    You have an invitation in progress
                    {names && (
                      <>
                        {' '}
                        for <bdi>{names}</bdi>
                      </>
                    )}
                    .
                  </>
                }
                ar={
                  <>
                    لديك دعوة لم تكتمل بعد
                    {names && (
                      <>
                        : <bdi>{names}</bdi>
                      </>
                    )}
                    .
                  </>
                }
              />
            </p>
            <div className={styles['shareRow']}>
              <Link className={styles['primary']} href={`/create/${existing.id}`}>
                <T en="Continue where you left off" ar="متابعة من حيث توقّفت" />
              </Link>
              <Link className={styles['secondary']} href={begin} prefetch={false}>
                <T en="Start a new one" ar="ابدأ دعوة جديدة" />
              </Link>
            </div>
          </div>
        ) : (
          <Link className={styles['primary']} href={begin} prefetch={false}>
            <T en="Begin" ar="ابدأ" />
          </Link>
        )}
        <h2 className={styles['needsTitle']}>
          <T en="Have these ready" ar="ما تحتاجانه للبدء" />
        </h2>
        <ul className={styles['needs']}>
          {NEEDS.map((need) => (
            <li key={need.title.en}>
              <span className={styles['needTitle']}>
                <T {...need.title} />
              </span>
              <span className={styles['needText']}>
                <T {...need.text} />
              </span>
            </li>
          ))}
        </ul>
        <p className={styles['note']}>
          <T
            en={`${PRICE.label.en} covers one invitation. You choose when to publish. After that, your link stays fixed. You can correct names for ${String(NAME_EDIT_DAYS)} days and edit the other details through your wedding day.`}
            ar={`سعر الدعوة الواحدة ${PRICE.label.ar}، وأنت تختار موعد نشرها. يبقى الرابط ثابتًا بعد النشر، ويمكنك تصحيح الاسمين خلال ${String(NAME_EDIT_DAYS)} أيام وتعديل بقية التفاصيل حتى نهاية يوم الزفاف.`}
          />
        </p>
      </main>
    </div>
  );
}
