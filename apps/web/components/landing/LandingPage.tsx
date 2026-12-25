import Image from 'next/image';
import Link from 'next/link';
import { siteUrl } from '@/lib/env';
import { PRICE } from '@/lib/pricing';
import {
  createHref,
  DEFAULT_SHOWCASE_TEMPLATE,
  moodsOf,
  previewOf,
  showcaseHref,
  TEMPLATES,
} from '@/lib/showcase-templates';
import styles from './Landing.module.css';
import { PhonePreview } from './PhonePreview';
import { StickyCta } from './StickyCta';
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
    text: 'We imagine the two of you as children and on your wedding day, and weave those scenes into your story.',
  },
  {
    title: 'Share one link',
    text: 'Send it on WhatsApp. Guests get the date, the venue, a map, a countdown and RSVP in one tap.',
  },
] as const;

const INCLUDED = [
  'Seven designs to choose from, each in light and dark',
  'Your story told from childhood to your wedding day',
  'Countdown, venue map, schedule and photo gallery',
  'RSVP by WhatsApp or your own form',
  'One link for all your guests, on any phone',
  'Update details any time; the link stays the same',
] as const;

/** The homepage: what Everlune is, the live result, how it works and what it costs. */
export function LandingPage({ whatsapp }: { readonly whatsapp?: string | undefined }) {
  const lead = DEFAULT_SHOWCASE_TEMPLATE;
  return (
    <div className={styles['page']}>
      <header className={styles['header']}>
        <Link href="/" className={styles['brand']}>
          Everlune
        </Link>
        <nav aria-label="Sections" className={styles['nav']}>
          <a href="#templates">Moods</a>
          <a href="#how">How it works</a>
          <a href="#pricing">Pricing</a>
        </nav>
        <Link href={createHref()} className={styles['headerCta']} prefetch={false}>
          Create yours
        </Link>
      </header>

      <main>
        <section className={styles['hero']} data-landing-hero aria-labelledby="hero-title">
          <div className={styles['heroCopy']}>
            <p className={styles['eyebrow']}>Cinematic wedding invitations</p>
            <h1 id="hero-title" className={styles['heroTitle']}>
              Your love story, <em className={styles['heroAccent']}>told like a film.</em>
            </h1>
            <p className={styles['heroLead']}>
              An invitation that unfolds as your guests scroll: from the two of you as children to
              your wedding day, then the date, the venue and RSVP. One link, sent on WhatsApp.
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
            <PhonePreview
              // The real invitation, recorded from its envelope to RSVP (scripts/record-showcase-tour.mjs).
              video={`/showcase-photos/previews/${lead}-tour-v3.mp4`}
              poster={`/showcase-photos/previews/${lead}-envelope.webp`}
              label="Example invitation for Layla and Omar, playing on a phone"
            />
          </div>
        </section>

        <section
          id="templates"
          className={`${styles['section']} ${styles['sectionAlt']}`}
          aria-labelledby="templates-title"
        >
          <p className={styles['eyebrow']}>Moods</p>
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
                      sizes="(min-width: 64rem) 320px, (min-width: 40rem) 45vw, 90vw"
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

        <section id="how" className={styles['section']} aria-labelledby="how-title">
          <div className={styles['split']}>
            <div className={styles['splitCopy']}>
              <p className={styles['eyebrow']}>How it works</p>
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
            <p className={styles['eyebrow']}>Pricing</p>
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

        <section className={styles['end']} data-landing-end aria-labelledby="end-title">
          <h2 id="end-title" className={styles['endTitle']}>
            Let your guests feel it before the day.
          </h2>
          <Link href={createHref()} className={styles['primary']} prefetch={false}>
            Create your invitation · {PRICE.label}
          </Link>
          {whatsapp && (
            <a
              href={`https://wa.me/${whatsapp}`}
              className={styles['endLink']}
              rel="noopener noreferrer"
              target="_blank"
            >
              Questions? Chat with us on WhatsApp
            </a>
          )}
        </section>
      </main>

      <footer className={styles['footer']}>
        <span>© Everlune</span>
      </footer>

      <StickyCta href={createHref()} />
    </div>
  );
}
