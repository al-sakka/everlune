import Image from 'next/image';
import Link from 'next/link';
import { siteUrl } from '@/lib/env';
import { SiteFooter } from '@/components/SiteFooter';
import { AccountMenuIfSignedIn } from '@/components/AccountMenu';
import { Track } from '@/components/Track';
import { CONTACT } from '@/lib/contact';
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
import { ChildhoodPortrait } from './ChildhoodPortrait';
import { Film } from './Film';
import styles from './Landing.module.css';
import { PhonePreview } from './PhonePreview';
import { StickyCta } from './StickyCta';
import { Welcome } from './Welcome';
import { WhatsAppChat } from './WhatsAppChat';

/** The host shown in the example WhatsApp link: the real site, or the brand name in development. */
const SITE_HOST = siteUrl.includes('localhost') ? 'everlune.app' : new URL(siteUrl).host;

const STEPS = [
  {
    title: 'Tell your story',
    text: 'Your names, how you met, the date and the venue. Choose your mood and see your invitation come alive instantly.',
  },
  {
    title: 'Add your photos',
    text: 'Add your favourites, and a childhood photo of each of you. We turn those two into one portrait of you as children, side by side.',
  },
  {
    title: 'Share one link',
    text: 'Send it on WhatsApp. Guests get the date, the venue, a map, a countdown and RSVP in one tap.',
  },
] as const;

const INCLUDED = [
  'Seven designs to choose from, each in light and dark',
  'An AI portrait of the two of you as children',
  'Countdown, venue map, schedule and photo gallery',
  'RSVP in the invitation, with a guest list for you',
  'One link for all your guests, on any phone',
  'Update details until the wedding day; the link stays the same',
] as const;

/** Every design's opening and recorded tour (scripts/record-showcase-tour.mjs), for the phone. */
const PHONE_MOODS = TEMPLATES.map(({ id, name }) => ({
  id,
  name,
  video: tourOf(id),
  poster: openingOf(id),
}));

/** The homepage: what Everlune is, the live result, how it works and what it costs. */
export function LandingPage() {
  const lead = DEFAULT_SHOWCASE_TEMPLATE;
  return (
    <div className={styles['page']}>
      <Track step="visit" />
      <Welcome />
      <header className={styles['header']}>
        <Brand />
        <nav aria-label="Sections" className={styles['nav']}>
          <a href="#templates">Moods</a>
          <a href="#how">How it works</a>
          <a href="#pricing">Pricing</a>
        </nav>
        <AccountMenuIfSignedIn look="quiet" className={styles['account']} />
        <Link href={createHref()} className={styles['headerCta']} prefetch={false}>
          Create yours
        </Link>
      </header>

      <main>
        <section className={styles['hero']} data-landing-hero aria-labelledby="hero-title">
          <div className={styles['heroCopy']}>
            <h1 id="hero-title" className={styles['heroTitle']}>
              Your love story, <em className={styles['heroAccent']}>told like a film.</em>
            </h1>
            <p className={styles['heroLead']}>
              A cinematic wedding invitation that unfolds as your guests scroll: from the two of you
              as children to your wedding day, then the date, the venue and RSVP. One link, sent on
              WhatsApp.
            </p>
            <div className={styles['heroActions']}>
              <Link href={createHref()} className={styles['primary']} prefetch={false}>
                Create yours · {PRICE.label}
              </Link>
              <Link href={showcaseHref(lead)} className={styles['textLink']}>
                Watch a full example
              </Link>
            </div>
          </div>
          <div className={styles['heroVisual']}>
            <PhonePreview moods={PHONE_MOODS} />
          </div>
        </section>

        <section
          id="film"
          className={`${styles['section']} ${styles['filmSection']}`}
          aria-labelledby="film-title"
        >
          <h2 id="film-title" className={styles['title']}>
            <span className={styles['filmPhrase']}>Don&rsquo;t send an invitation.</span>{' '}
            <span className={styles['filmPhrase']}>Tell a story.</span>
          </h2>
          <p className={styles['text']}>One minute, from the broken seal to the last yes.</p>
          <Film />
        </section>

        <section
          id="templates"
          className={`${styles['section']} ${styles['sectionAlt']}`}
          aria-labelledby="templates-title"
        >
          <h2 id="templates-title" className={styles['title']}>
            Choose your mood.
          </h2>
          <p className={styles['text']}>
            Seven designs, each in light and dark. Tap one to watch the full invitation, exactly as
            guests see it.
          </p>
          <ul className={styles['cards']}>
            {TEMPLATES.map((template) => (
              <li key={template.id} className={styles['card']}>
                {/* One opening frame, half by day and half by night. */}
                <span className={styles['cardMedia']}>
                  {(['light', 'dark'] as const).map((mood) => (
                    <Image
                      key={mood}
                      src={previewOf(template.id, mood)}
                      alt=""
                      fill
                      sizes="(min-width: 60rem) 260px, (min-width: 40rem) 45vw, 76vw"
                      className={styles['cardImage']}
                      data-mood={mood}
                    />
                  ))}
                </span>
                <div className={styles['cardBody']}>
                  <h3 className={styles['cardTitle']}>{template.name}</h3>
                  <p className={styles['cardText']}>{template.description}</p>
                  <div className={styles['cardMoods']}>
                    {moodsOf(template.id).map((style) => (
                      <Link
                        key={style.id}
                        href={showcaseHref(style.id)}
                        className={styles['cardMood']}
                        aria-label={`Watch ${style.name}`}
                        prefetch={false}
                      >
                        {style.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>

        <ChildhoodPortrait />

        <section id="how" className={styles['section']} aria-labelledby="how-title">
          <div className={styles['split']}>
            <div className={styles['splitCopy']}>
              <h2 id="how-title" className={styles['title']}>
                Three simple steps.
              </h2>
              <ol className={styles['steps']}>
                {STEPS.map((step) => (
                  <li key={step.title} className={styles['step']}>
                    <h3 className={styles['stepTitle']}>{step.title}</h3>
                    <p className={styles['stepText']}>{step.text}</p>
                  </li>
                ))}
              </ol>
            </div>
            {/* What a guest receives. */}
            <WhatsAppChat link={`${SITE_HOST}/i/layla-and-omar`} />
          </div>
        </section>

        <section id="pricing" className={styles['section']} aria-labelledby="pricing-title">
          <div className={styles['pricing']}>
            <h2 id="pricing-title" className={styles['title']}>
              One invitation. One price.
            </h2>
            <p className={styles['price']}>
              <span className={styles['priceAmount']}>{PRICE.amount}</span>
              <span className={styles['priceCurrency']}>{PRICE.currency}</span>
            </p>
            <ul className={styles['included']}>
              {INCLUDED.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <Link href={createHref()} className={styles['primary']} prefetch={false}>
              Create your invitation
            </Link>
            <p className={styles['note']}>
              Got a code from your wedding planner, venue or photographer? Enter it at checkout.
            </p>
          </div>
        </section>

        <Community />

        <section className={styles['end']} data-landing-end aria-labelledby="end-title">
          <h2 id="end-title" className={styles['endTitle']}>
            Let your guests feel it before the day.
          </h2>
          <Link href={createHref()} className={styles['primary']} prefetch={false}>
            Create your invitation · {PRICE.label}
          </Link>
          <a
            href={CONTACT.whatsapp}
            className={styles['endLink']}
            rel="noopener noreferrer"
            target="_blank"
          >
            Questions? Chat with us on WhatsApp
          </a>
        </section>
      </main>

      <SiteFooter className={styles['footer']} />

      <StickyCta href={createHref()} />
    </div>
  );
}
