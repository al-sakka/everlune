'use client';

import Image from 'next/image';
import Link from 'next/link';
import { SiteFooter } from '@/components/SiteFooter';
import { AccountMenuIfSignedIn } from '@/components/AccountMenu';
import { Track } from '@/components/Track';
import { useLanguage, useSay } from '@/components/language/LanguageProvider';
import { LanguageSwitch } from '@/components/language/LanguageSwitch';
import { CONTACT } from '@/lib/contact';
import { inBoth, localHref, type Words } from '@/lib/language';
import { PRICE } from '@/lib/pricing';
import {
  createHref,
  DEFAULT_SHOWCASE_TEMPLATE,
  moodsOf,
  openingOf,
  previewOf,
  showcaseHref,
  TEMPLATES,
  tourOf,
} from '@/lib/showcase-templates';
import { Brand } from '@/components/Brand';
import { Community } from './Community';
import { ChildhoodPortrait, type ChildhoodPhotos } from './ChildhoodPortrait';
import { Film } from './Film';
import styles from './Landing.module.css';
import { PhonePreview } from './PhonePreview';
import { StickyCta } from './StickyCta';
import { Welcome } from './Welcome';
import { WhatsAppChat } from './WhatsAppChat';

const STEPS: readonly { readonly title: Words; readonly text: Words }[] = [
  {
    title: { en: 'Tell your story', ar: 'احكِ حكايتكما' },
    text: {
      en: 'Your names, how you met, the date and the venue. Choose your mood and see your invitation come alive instantly.',
      ar: 'اسماكما، وكيف التقيتما، والموعد والمكان. اختر التصميم وشاهد دعوتك تنبض بالحياة في الحال.',
    },
  },
  {
    title: { en: 'Add your photos', ar: 'أضف صوركما' },
    text: {
      en: 'Add your favourites, and a childhood photo of each of you. We turn those two into one portrait of you as children, side by side.',
      ar: 'أضف أجمل صوركما، وصورة من طفولة كل منكما. نحوّل هاتين الصورتين إلى صورة واحدة تجمعكما طفلين جنبًا إلى جنب.',
    },
  },
  {
    title: { en: 'Share one link', ar: 'شارك رابطًا واحدًا' },
    text: {
      en: 'Send it on WhatsApp. Guests get the date, the venue, a map, a countdown and RSVP in one tap.',
      ar: 'أرسله على واتساب. يجد ضيوفكم الموعد والمكان والخريطة والعد التنازلي، ويؤكدون حضورهم بلمسة.',
    },
  },
];

const INCLUDED: readonly Words[] = [
  {
    en: 'Seven designs to choose from, each in light and dark',
    ar: 'سبعة تصاميم، كل منها بنسخة فاتحة وأخرى داكنة',
  },
  {
    en: 'An AI portrait of the two of you as children',
    ar: 'صورة تجمعكما طفلين، مصنوعة بالذكاء الاصطناعي',
  },
  {
    en: 'Countdown, venue map, schedule and photo gallery',
    ar: 'عد تنازلي وخريطة للمكان وبرنامج الحفل ومعرض صور',
  },
  {
    en: 'RSVP in the invitation, with a guest list for you',
    ar: 'تأكيد الحضور من داخل الدعوة، مع قائمة ضيوف لك',
  },
  {
    en: 'One link for all your guests, on any phone',
    ar: 'رابط واحد لكل ضيوفكم، يعمل على أي هاتف',
  },
  {
    en: 'Update details until the wedding day; the link stays the same',
    ar: 'عدّل التفاصيل حتى يوم الزفاف، والرابط يبقى كما هو',
  },
];

/** Every design's opening and recorded tour (scripts/record-showcase-tour.mjs), for the phone. */
const PHONE_MOODS = inBoth((language) =>
  TEMPLATES.map(({ id, name }) => ({
    id,
    name,
    video: tourOf(id, language),
    poster: openingOf(id, language),
  })),
);

/** The homepage: what Everlune is, the live result, how it works and what it costs. */
export function LandingPage({
  host,
  childhood,
}: {
  /** The host shown in the example WhatsApp link. */
  readonly host: string;
  readonly childhood: ChildhoodPhotos;
}) {
  const lead = DEFAULT_SHOWCASE_TEMPLATE;
  const say = useSay();
  const language = useLanguage();
  return (
    <div className={styles['page']} data-site>
      <Track step="visit" />
      <Welcome />
      <header className={styles['header']} data-glide="header">
        <Brand />
        <nav aria-label={say({ en: 'Sections', ar: 'الأقسام' })} className={styles['nav']}>
          <a href="#templates">{say({ en: 'Moods', ar: 'التصاميم' })}</a>
          <a href="#how">{say({ en: 'How it works', ar: 'كيف تعمل' })}</a>
          <a href="#pricing">{say({ en: 'Pricing', ar: 'السعر' })}</a>
        </nav>
        <AccountMenuIfSignedIn look="quiet" className={styles['account']} />
        <LanguageSwitch glide className={styles['language']} />
        <Link href={createHref()} className={styles['headerCta']} prefetch={false}>
          {say({ en: 'Create yours', ar: 'أنشئ دعوتك' })}
        </Link>
      </header>

      <main>
        <section className={styles['hero']} data-landing-hero aria-labelledby="hero-title">
          <div className={styles['heroCopy']} data-glide="copy">
            <h1 id="hero-title" className={styles['heroTitle']}>
              {say({ en: 'Your love story,', ar: 'قصة حبكما،' })}{' '}
              <em className={styles['heroAccent']}>
                {say({ en: 'told like a film.', ar: 'تُروى كفيلم.' })}
              </em>
            </h1>
            <p className={styles['heroLead']}>
              {say({
                en: 'A cinematic wedding invitation that unfolds as your guests scroll: from the two of you as children to your wedding day, then the date, the venue and RSVP. One link, sent on WhatsApp.',
                ar: 'دعوة زفاف سينمائية تتكشّف كلما مرّر ضيوفكم الشاشة: من طفولتكما إلى يوم زفافكما، ثم الموعد والمكان وتأكيد الحضور. رابط واحد ترسله على واتساب.',
              })}
            </p>
            <div className={styles['heroActions']}>
              <Link href={createHref()} className={styles['primary']} prefetch={false}>
                {say({ en: 'Create yours', ar: 'أنشئ دعوتك' })} · {say(PRICE.label)}
              </Link>
              <Link href={localHref(showcaseHref(lead), language)} className={styles['textLink']}>
                {say({ en: 'Watch a full example', ar: 'شاهد مثالًا كاملًا' })}
              </Link>
            </div>
          </div>
          <div className={styles['heroVisual']} data-glide="phone">
            <PhonePreview moods={PHONE_MOODS[language]} />
          </div>
        </section>

        <section
          id="film"
          className={`${styles['section']} ${styles['filmSection']}`}
          aria-labelledby="film-title"
        >
          <h2 id="film-title" className={styles['title']}>
            <span className={styles['filmPhrase']}>
              {say({ en: 'Don’t send an invitation.', ar: 'لا ترسل دعوة.' })}
            </span>{' '}
            <span className={styles['filmPhrase']}>
              {say({ en: 'Tell a story.', ar: 'احكِ حكاية.' })}
            </span>
          </h2>
          <p className={styles['text']}>
            {say({
              en: 'One minute, from the broken seal to the last yes.',
              ar: 'دقيقة واحدة، من كسر الختم إلى آخر «نعم».',
            })}
          </p>
          <Film />
        </section>

        <section
          id="templates"
          className={`${styles['section']} ${styles['sectionAlt']}`}
          aria-labelledby="templates-title"
        >
          <h2 id="templates-title" className={styles['title']}>
            {say({ en: 'Choose your mood.', ar: 'اختر التصميم الذي يشبهكما.' })}
          </h2>
          <p className={styles['text']}>
            {say({
              en: 'Seven designs, each in light and dark. Tap one to watch the full invitation, exactly as guests see it.',
              ar: 'سبعة تصاميم، كل منها فاتح وداكن. المس أحدها لتشاهد الدعوة كاملة كما يراها ضيوفكم.',
            })}
          </p>
          <ul className={styles['cards']}>
            {TEMPLATES.map((template) => (
              <li key={template.id} className={styles['card']}>
                {/* One opening frame, half by day and half by night. */}
                <span className={styles['cardMedia']}>
                  {(['light', 'dark'] as const).map((mood) => (
                    <Image
                      key={mood}
                      src={previewOf(template.id, mood, language)}
                      alt=""
                      fill
                      sizes="(min-width: 60rem) 260px, (min-width: 40rem) 45vw, 76vw"
                      className={styles['cardImage']}
                      data-mood={mood}
                    />
                  ))}
                </span>
                <div className={styles['cardBody']}>
                  <h3 className={styles['cardTitle']}>{say(template.name)}</h3>
                  <p className={styles['cardText']}>{say(template.description)}</p>
                  <div className={styles['cardMoods']}>
                    {moodsOf(template.id).map((style) => (
                      <Link
                        key={style.id}
                        href={localHref(showcaseHref(style.id), language)}
                        className={styles['cardMood']}
                        aria-label={say({
                          en: `Watch ${style.name.en}`,
                          ar: `شاهد ${style.name.ar}`,
                        })}
                        prefetch={false}
                      >
                        {say(style.label)}
                      </Link>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <ChildhoodPortrait photos={childhood} />

        <section id="how" className={styles['section']} aria-labelledby="how-title">
          <div className={styles['split']}>
            <div className={styles['splitCopy']}>
              <h2 id="how-title" className={styles['title']}>
                {say({ en: 'Three simple steps.', ar: 'ثلاث خطوات بسيطة.' })}
              </h2>
              <ol className={styles['steps']}>
                {STEPS.map((step) => (
                  <li key={step.title.en} className={styles['step']}>
                    <h3 className={styles['stepTitle']}>{say(step.title)}</h3>
                    <p className={styles['stepText']}>{say(step.text)}</p>
                  </li>
                ))}
              </ol>
            </div>
            {/* What a guest receives. */}
            <WhatsAppChat link={`${host}/i/layla-and-omar`} />
          </div>
        </section>

        <section id="pricing" className={styles['section']} aria-labelledby="pricing-title">
          <div className={styles['pricing']}>
            <h2 id="pricing-title" className={styles['title']}>
              {say({ en: 'One invitation. One price.', ar: 'دعوة واحدة. سعر واحد.' })}
            </h2>
            <p className={styles['price']}>
              <span className={styles['priceAmount']}>{PRICE.amount}</span>
              <span className={styles['priceCurrency']}>{say(PRICE.currency)}</span>
            </p>
            <ul className={styles['included']}>
              {INCLUDED.map((item) => (
                <li key={item.en}>{say(item)}</li>
              ))}
            </ul>
            <Link href={createHref()} className={styles['primary']} prefetch={false}>
              {say({ en: 'Create your invitation', ar: 'أنشئ دعوتك' })}
            </Link>
            <p className={styles['note']}>
              {say({
                en: 'Got a code from your wedding planner, venue or photographer? Enter it at checkout.',
                ar: 'لديك كود من منظّم الحفل أو القاعة أو المصوّر؟ أدخله عند الدفع.',
              })}
            </p>
          </div>
        </section>

        <Community />

        <section className={styles['end']} data-landing-end aria-labelledby="end-title">
          <h2 id="end-title" className={styles['endTitle']}>
            {say({
              en: 'Let your guests feel it before the day.',
              ar: 'دع ضيوفكم يعيشون الفرحة قبل يومها.',
            })}
          </h2>
          <Link href={createHref()} className={styles['primary']} prefetch={false}>
            {say({ en: 'Create your invitation', ar: 'أنشئ دعوتك' })} · {say(PRICE.label)}
          </Link>
          <a
            href={CONTACT.whatsapp}
            className={styles['endLink']}
            rel="noopener noreferrer"
            target="_blank"
          >
            {say({
              en: 'Questions? Chat with us on WhatsApp',
              ar: 'عندك سؤال؟ تحدث معنا على واتساب',
            })}
          </a>
        </section>
      </main>

      <SiteFooter className={styles['footer']} />

      <StickyCta href={createHref()} />
    </div>
  );
}
