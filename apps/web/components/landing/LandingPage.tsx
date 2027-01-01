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
    title: { en: 'Start with the two of you', ar: 'ابدآ بحكايتكما' },
    text: {
      en: 'Add your names, how you met and where you’ll celebrate. Choose a design and see how your story looks on screen.',
      ar: 'اكتبا اسميكما وقصة لقائكما وموعد الزفاف ومكانه. ثم اختارا تصميمًا وشاهدا كيف تبدو حكايتكما على الشاشة.',
    },
  },
  {
    title: { en: 'Choose the photos you love', ar: 'اختارا صوركما المفضّلة' },
    text: {
      en: 'Pick your favourite photos together. Add one childhood photo each and we’ll create a portrait of the two of you as children.',
      ar: 'اختارا الصور التي تحبّانها. وإذا أضفتما صورة من طفولة كلّ منكما، نصنع منها صورة تجمعكما طفلين.',
    },
  },
  {
    title: { en: 'Send your invitation', ar: 'أرسلا الدعوة' },
    text: {
      en: 'Share one link on WhatsApp. Guests can find the date, follow the map, count down with you and let you know if they’re coming.',
      ar: 'شاركا رابطًا واحدًا عبر واتساب. سيجد ضيوفكما الموعد والخريطة والعدّ التنازلي، ويمكنهم تأكيد الحضور من الدعوة نفسها.',
    },
  },
];

const INCLUDED: readonly Words[] = [
  {
    en: 'Seven designs, each with a light and a dark edition',
    ar: 'سبعة تصاميم، لكلّ منها مظهر فاتح وآخر داكن',
  },
  {
    en: 'An AI portrait of the two of you as children',
    ar: 'صورة تجمعكما في الطفولة بالذكاء الاصطناعي',
  },
  {
    en: 'Countdown, venue map, schedule and photo gallery',
    ar: 'عدّ تنازلي وخريطة للمكان وبرنامج للحفل وألبوم صور',
  },
  {
    en: 'Guest replies collected in one list',
    ar: 'ردود الضيوف في قائمة واحدة',
  },
  {
    en: 'One link for all your guests, on any phone',
    ar: 'رابط واحد يفتحه جميع الضيوف من هواتفهم',
  },
  {
    en: 'Edit the details through your wedding day and keep the same link',
    ar: 'إمكانية تعديل التفاصيل حتى نهاية يوم الزفاف مع الاحتفاظ بالرابط نفسه',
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
          <a href="#templates">{say({ en: 'Designs', ar: 'التصاميم' })}</a>
          <a href="#how">{say({ en: 'How it works', ar: 'كيف تعمل الدعوة؟' })}</a>
          <a href="#pricing">{say({ en: 'Pricing', ar: 'السعر' })}</a>
        </nav>
        <AccountMenuIfSignedIn look="quiet" className={styles['account']} />
        <LanguageSwitch glide className={styles['language']} />
        <Link href={createHref()} className={styles['headerCta']} prefetch={false}>
          {say({ en: 'Make your invitation', ar: 'أنشئ دعوتك' })}
        </Link>
      </header>

      <main>
        <section className={styles['hero']} data-landing-hero aria-labelledby="hero-title">
          <div className={styles['heroCopy']} data-glide="copy">
            <h1 id="hero-title" className={styles['heroTitle']}>
              {say({ en: 'Your wedding invitation,', ar: 'دعوة زفافكما،' })}{' '}
              <em className={styles['heroAccent']}>
                {say({ en: 'scene by scene.', ar: 'مشهدًا بعد مشهد.' })}
              </em>
            </h1>
            <p className={styles['heroLead']}>
              {say({
                en: 'Let your guests meet the kids you once were and the couple you’ve become. One WhatsApp link takes them through your story, shows them where to celebrate and gives them a place to RSVP.',
                ar: 'من صور الطفولة إلى يوم الزفاف، شاركا ضيوفكما اللحظات التي أوصلتكما إلى هنا. برابط واحد عبر واتساب، يقرأ ضيوفكما حكايتكما ويجدون موعد الحفل ومكانه ويؤكّدون حضورهم.',
              })}
            </p>
            <div className={styles['heroActions']}>
              <Link href={createHref()} className={styles['primary']} prefetch={false}>
                {say({ en: 'Make your invitation', ar: 'أنشئ دعوتك' })} · {say(PRICE.label)}
              </Link>
              <Link href={localHref(showcaseHref(lead), language)} className={styles['textLink']}>
                {say({ en: 'Open a sample invitation', ar: 'استعرض دعوة كاملة' })}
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
              {say({ en: 'The envelope opens.', ar: 'ينفتح الظرف،' })}
            </span>{' '}
            <span className={styles['filmPhrase']}>
              {say({ en: 'Your story begins.', ar: 'وتبدأ حكايتكما.' })}
            </span>
          </h2>
          <p className={styles['text']}>
            {say({
              en: 'Watch a minute of the guest experience, from opening the seal to sending a reply.',
              ar: 'في دقيقة واحدة، شاهدا الدعوة كما يراها ضيوفكما، من فتح الظرف إلى إرسال الرد.',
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
            {say({ en: 'Find a design that feels like you', ar: 'اختارا تصميمًا يشبهكما' })}
          </h2>
          <p className={styles['text']}>
            {say({
              en: 'Explore seven designs in light or dark. Open any one to experience the invitation just as your guests will.',
              ar: 'استكشفا سبعة تصاميم بألوان فاتحة وداكنة. افتحا أي تصميم لتجربة الدعوة كما ستصل إلى ضيوفكما.',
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
                          ar: `شاهد دعوة بتصميم ${style.name.ar}`,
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
                {say({
                  en: 'From your story to their phones',
                  ar: 'من حكايتكما إلى هواتف ضيوفكما',
                })}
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
              {say({ en: 'Everything in your invitation', ar: 'ماذا تتضمّن دعوتكما؟' })}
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
                ar: 'إذا حصلتما على رمز خصم من منظّم الزفاف أو القاعة أو المصوّر، فأدخلاه عند الدفع.',
              })}
            </p>
          </div>
        </section>

        <Community />

        <section className={styles['end']} data-landing-end aria-labelledby="end-title">
          <h2 id="end-title" className={styles['endTitle']}>
            {say({
              en: 'Who will you invite first?',
              ar: 'من أول من ستدعوانه؟',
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
              en: 'Have a question? Message us on WhatsApp',
              ar: 'هل لديكما سؤال؟ يسعدنا التواصل عبر واتساب',
            })}
          </a>
        </section>
      </main>

      <SiteFooter className={styles['footer']} />

      <StickyCta href={createHref()} />
    </div>
  );
}
