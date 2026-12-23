import Image from 'next/image';
import Link from 'next/link';
import { siteUrl } from '@/lib/env';
import { PRICE } from '@/lib/pricing';
import {
  createHref,
  DEFAULT_SHOWCASE_TEMPLATE,
  embedHref,
  SHOWCASE_TEMPLATES,
  showcaseHref,
} from '@/lib/showcase-templates';
import styles from './Landing.module.css';
import { PhonePreview } from './PhonePreview';
import { StickyCta } from './StickyCta';
import { ThenNow } from './ThenNow';
import { WhatsAppChat } from './WhatsAppChat';

/** Opening frame of each style, captured from the real rendering (scripts/capture-showcase-previews.mjs). */
const previewOf = (id: string) => `/showcase-photos/previews/${id}.webp`;

/** The host shown in the example WhatsApp link: the real site, or the brand name in development. */
const SITE_HOST = siteUrl.includes('localhost') ? 'everlune.app' : new URL(siteUrl).host;

const STYLE_BLURBS: Record<string, string> = {
  floral: 'Soft blush paper, climbing vines and falling petals. Romantic and bright.',
  'floral-dark': 'The same garden by moonlight: deep plum, rose blossoms and pale sage.',
  // Paused templates, for when they return:
  // minimalist: 'Quiet, editorial and timeless. Generous white space and fine typography.',
  // luxury: 'Black and gold, framed in arches. A grand evening in every scroll.',
};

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
  'The Floral design, in a light or dark mood',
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
              <Link href={showcaseHref(lead)} className={styles['secondary']}>
                Watch a full example
              </Link>
            </div>
          </div>
          <div className={styles['heroVisual']}>
            <PhonePreview
              // `?envelope`: the phone opens the invitation's envelope, as a guest would.
              src={`${embedHref(lead)}?envelope`}
              poster={`/showcase-photos/previews/${lead}-envelope.webp`}
              label="Example invitation for Layla and Omar, playing on a phone"
            />
          </div>
        </section>

        <section className={styles['section']} aria-labelledby="ai-title">
          <div className={styles['split']}>
            <div className={styles['splitCopy']}>
              <p className={styles['eyebrow']}>From your photos</p>
              <h2 id="ai-title" className={styles['title']}>
                Then and now, in one story.
              </h2>
              <p className={styles['text']}>
                Upload a few photos of the two of you. We imagine you as children and on your
                wedding day, and your invitation opens with where it all began.
              </p>
              <p className={styles['note']}>Example images. Drag to compare.</p>
            </div>
            <ThenNow
              then={{
                src: '/showcase-photos/childhood-her.jpg',
                alt: 'A little girl in a polka-dot dress',
                label: '1996',
              }}
              now={{
                src: '/showcase-photos/bride.jpg',
                alt: 'A bride beneath a cloud of tulle veil',
                label: '2027',
              }}
            />
          </div>
        </section>

        <section id="templates" className={styles['section']} aria-labelledby="templates-title">
          <p className={styles['eyebrow']}>Moods</p>
          <h2 id="templates-title" className={styles['title']}>
            Choose your mood.
          </h2>
          <p className={styles['text']}>
            Tap one to watch the full invitation, exactly as guests see it.
          </p>
          <ul className={styles['cards']}>
            {SHOWCASE_TEMPLATES.map((style) => (
              <li key={style.id} className={styles['card']}>
                <Link href={showcaseHref(style.id)} className={styles['cardLink']}>
                  <span className={styles['cardMedia']}>
                    <Image
                      src={previewOf(style.id)}
                      alt=""
                      fill
                      sizes="(min-width: 64rem) 320px, (min-width: 40rem) 45vw, 90vw"
                      className={styles['cardImage']}
                    />
                  </span>
                  <span className={styles['cardBody']}>
                    <span className={styles['cardTitle']}>{style.name}</span>
                    <span className={styles['cardText']}>{STYLE_BLURBS[style.id]}</span>
                    <span className={styles['cardAction']}>Watch the example →</span>
                  </span>
                </Link>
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
              className={styles['secondary']}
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
