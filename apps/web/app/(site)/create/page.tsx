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
      en: 'Your names, your story and your photos, in a cinematic wedding invitation.',
      ar: 'اسماكما وحكايتكما وصوركما، في دعوة زفاف سينمائية.',
    },
  },
);

const NEEDS: readonly { readonly title: Words; readonly text: Words }[] = [
  {
    title: { en: 'Your names and the day', ar: 'اسماكما واليوم' },
    text: {
      en: 'Date, time and venue, with a map link if you have one.',
      ar: 'التاريخ والوقت والمكان، ورابط الخريطة إن وُجد.',
    },
  },
  {
    title: { en: 'A few photos', ar: 'بضع صور' },
    text: {
      en: 'One of you two, a portrait of each, and favourites for the gallery.',
      ar: 'صورة لكما معًا، وصورة لكل منكما، وأجمل الصور للمعرض.',
    },
  },
  {
    title: { en: 'Your story', ar: 'حكايتكما' },
    text: {
      en: 'A few lines about how it began, plus a childhood photo of each of you.',
      ar: 'أسطر قليلة عن البداية، وصورة من طفولة كل منكما.',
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
          <T en="Let’s create your invitation" ar="هيا ننشئ دعوتك" />
        </h1>
        <p className={styles['lead']}>
          <T
            en="Sign in, pay once, then about ten minutes of details. Everything saves as you go, so you can stop and come back whenever you like."
            ar="سجّل الدخول، وادفع مرة واحدة، ثم نحو عشر دقائق من التفاصيل. يُحفظ كل شيء أثناء الكتابة، فتوقف وعُد متى شئت."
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
                <T en="Continue where you left off" ar="أكمل من حيث توقفت" />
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
          <T en="What you’ll need" ar="ما ستحتاج إليه" />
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
            en={`${PRICE.label.en} for one invitation. Nothing is shared until you publish. After that, you can correct names for ${String(NAME_EDIT_DAYS)} days and change the rest until your wedding day.`}
            ar={`${PRICE.label.ar} لدعوة واحدة. لا يُنشر شيء قبل أن تقرر أنت. بعدها يمكنك تصحيح الأسماء خلال ${String(NAME_EDIT_DAYS)} أيام، وتعديل الباقي حتى يوم الزفاف.`}
          />
        </p>
      </main>
    </div>
  );
}
