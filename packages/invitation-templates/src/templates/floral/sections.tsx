import { translateParts, type RenderContext, type SectionType } from '@everlune/invitation-core';
import {
  Countdown,
  countdownLabels,
  InvitationImage,
  Message,
  Paragraphs,
  type SectionProps,
} from '@everlune/invitation-react';
import type { ReactNode } from 'react';
import { CoupleNames, externalLinkProps, motion } from '../../shared';
import styles from './floral.styles';
import { Divider, Sprig, Wreath } from './ornaments';

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

const BAND_CLASS: Readonly<Record<SectionType, keyof typeof styles>> = {
  hero: 'bandHero',
  couple: 'bandCouple',
  story: 'bandStory',
  countdown: 'bandCountdown',
  details: 'bandDetails',
  schedule: 'bandSchedule',
  location: 'bandLocation',
  gallery: 'bandGallery',
  rsvp: 'bandRsvp',
  closing: 'bandClosing',
};

/**
 * Full-bleed section band. Bands alternate between paper and blush (by render position) so the
 * rhythm holds whichever sections the customer enables; per-section theme colours win.
 */
function Band({
  type,
  index,
  title,
  wide = false,
  children,
}: {
  type: SectionType;
  index: number;
  title: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={cx(styles.band, index % 2 === 1 && styles.tinted, styles[BAND_CLASS[type]])}
    >
      <div className={cx(styles.inner, wide && styles.innerWide, motion.reveal)}>
        <Divider className={styles.divider} />
        <h2 className={styles.heading}>{title}</h2>
        {children}
      </div>
    </section>
  );
}

/** Decorative monogram from the partners' initials, joined the locale's way ("&" / "و"). */
function Monogram({ context }: { context: RenderContext }) {
  const initial = (name: string) => Array.from(name)[0] ?? '';
  const parts = translateParts(context.messages, 'couple.names', {
    partner1: initial(context.couple.partner1.name),
    partner2: initial(context.couple.partner2.name),
  });
  return (
    <span className={styles.monogram} aria-hidden="true">
      {parts.map((part, index) => (
        <span key={index} className={part.kind === 'text' ? styles.monogramJoiner : undefined}>
          {part.text}
        </span>
      ))}
    </span>
  );
}

export function Hero({ section, context }: SectionProps<'hero'>) {
  const { event } = context;
  return (
    <header className={cx(styles.hero, styles.bandHero, section.image && styles.heroWithImage)}>
      <div className={cx(styles.heroArt, motion.enter)}>
        {section.image ? (
          <div className={styles.archFrame}>
            <div className={styles.arch}>
              <InvitationImage
                image={section.image}
                sizes="(min-width: 60rem) 28rem, (min-width: 32rem) 26rem, 84vw"
                priority
                className={styles.archImage}
              />
            </div>
            <Sprig className={cx(styles.ornament, styles.sprigStart)} />
            <Sprig className={cx(styles.ornament, styles.sprigEnd)} />
          </div>
        ) : (
          <div className={styles.wreathWrap}>
            <Wreath className={cx(styles.ornament, styles.wreath)} />
            <Monogram context={context} />
          </div>
        )}
      </div>
      <div className={styles.heroText}>
        <p className={cx(styles.eyebrow, motion.enter, motion.delay1)}>
          <Message context={context} id="hero.eyebrow" />
        </p>
        <h1 className={cx(styles.names, motion.enter, motion.delay1)}>
          <CoupleNames
            context={context}
            nameClassName={styles.name}
            joinerClassName={styles.joiner}
          />
        </h1>
        <p className={cx(styles.invite, motion.enter, motion.delay2)}>
          <Message context={context} id="template.hero.invite" />
        </p>
        {section.tagline && (
          <p className={cx(styles.tagline, motion.enter, motion.delay2)} dir="auto">
            {section.tagline}
          </p>
        )}
        {(section.showDate || section.showVenue) && (
          <div className={cx(styles.heroMeta, motion.enter, motion.delay3)}>
            {section.showDate && (
              <time className={styles.heroDate} dateTime={event.isoDate}>
                {event.dateLong}
              </time>
            )}
            {section.showVenue && <bdi className={styles.heroVenue}>{event.venue.name}</bdi>}
          </div>
        )}
      </div>
    </header>
  );
}

export function Couple({ section, context, index }: SectionProps<'couple'>) {
  const partners = [
    { person: context.couple.partner1, profile: section.partner1 },
    { person: context.couple.partner2, profile: section.partner2 },
  ];
  return (
    <Band type="couple" index={index} title={section.title}>
      {section.intro && <Paragraphs text={section.intro} className={styles.lead} />}
      <div className={styles.partners}>
        {partners.map(({ person, profile }) => (
          <figure key={person.fullName} className={styles.partner}>
            {profile.photo && (
              <div className={styles.portraitFrame}>
                <InvitationImage
                  image={profile.photo}
                  sizes="(min-width: 48rem) 15rem, 62vw"
                  className={styles.portrait}
                />
              </div>
            )}
            <figcaption className={styles.partnerCaption}>
              <bdi className={styles.partnerName}>{person.fullName}</bdi>
              {person.family && (
                <span className={styles.muted} dir="auto">
                  {person.family}
                </span>
              )}
              {profile.bio && <Paragraphs text={profile.bio} className={styles.body} />}
            </figcaption>
          </figure>
        ))}
      </div>
    </Band>
  );
}

export function Story({ section, index }: SectionProps<'story'>) {
  return (
    <Band type="story" index={index} title={section.title}>
      <div className={styles.prose}>
        {section.paragraphs.map((paragraph, i) => (
          <Paragraphs key={i} text={paragraph} />
        ))}
      </div>
      {section.milestones.length > 0 && (
        <ol className={styles.timeline}>
          {section.milestones.map((milestone, i) => (
            <li key={i} className={styles.timelineItem}>
              <span className={styles.timelineLabel} dir="auto">
                {milestone.label}
              </span>
              <span className={styles.timelineTitle} dir="auto">
                {milestone.title}
              </span>
              {milestone.text && (
                <span className={styles.muted} dir="auto">
                  {milestone.text}
                </span>
              )}
            </li>
          ))}
        </ol>
      )}
    </Band>
  );
}

export function CountdownSection({ section, context, index }: SectionProps<'countdown'>) {
  return (
    <Band type="countdown" index={index} title={section.title}>
      <Countdown
        targetEpochMs={section.targetEpochMs}
        intlLocale={context.locale.intlLocale}
        showSeconds={section.showSeconds}
        labels={countdownLabels(context)}
        classNames={{
          root: styles.countdown,
          unit: styles.countdownUnit,
          value: styles.countdownValue,
          label: styles.countdownLabel,
          message: styles.lead,
        }}
      />
      <p className={styles.muted}>
        <time dateTime={context.event.isoDate}>{context.event.dateLong}</time>
      </p>
    </Band>
  );
}

export function Details({ section, context, index }: SectionProps<'details'>) {
  const { event } = context;
  return (
    <Band type="details" index={index} title={section.title}>
      <dl className={styles.cards}>
        <div className={styles.card}>
          <dt className={styles.cardLabel}>
            <Message context={context} id="details.date" />
          </dt>
          <dd className={styles.cardValue}>
            <time dateTime={event.isoDate}>{event.dateLong}</time>
          </dd>
        </div>
        <div className={styles.card}>
          <dt className={styles.cardLabel}>
            <Message context={context} id="details.time" />
          </dt>
          <dd className={styles.cardValue}>{section.timeLabel}</dd>
        </div>
        <div className={styles.card}>
          <dt className={styles.cardLabel}>
            <Message context={context} id="details.venue" />
          </dt>
          <dd className={styles.cardValue}>
            <bdi>{event.venue.name}</bdi>
          </dd>
        </div>
        {section.dressCode && (
          <div className={styles.card}>
            <dt className={styles.cardLabel}>
              <Message context={context} id="details.dressCode" />
            </dt>
            <dd className={styles.cardValue} dir="auto">
              {section.dressCode}
            </dd>
          </div>
        )}
      </dl>
      {section.notes && <Paragraphs text={section.notes} className={styles.muted} />}
      {section.calendarUrl && (
        <a className={styles.ghostButton} href={section.calendarUrl} download>
          <Message context={context} id="details.addToCalendar" />
        </a>
      )}
    </Band>
  );
}

export function Schedule({ section, index }: SectionProps<'schedule'>) {
  return (
    <Band type="schedule" index={index} title={section.title}>
      <ol className={styles.schedule}>
        {section.items.map((item) => (
          <li key={`${item.time}-${item.title}`} className={styles.scheduleItem}>
            <time className={styles.scheduleTime} dateTime={item.time}>
              {item.timeLabel}
            </time>
            <span className={styles.scheduleBody}>
              <span className={styles.scheduleTitle} dir="auto">
                {item.title}
              </span>
              {item.description && (
                <span className={styles.muted} dir="auto">
                  {item.description}
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
    </Band>
  );
}

export function Location({ section, context, index }: SectionProps<'location'>) {
  const { venue } = context.event;
  return (
    <Band type="location" index={index} title={section.title}>
      <div className={styles.venueCard}>
        <p className={styles.venueName}>
          <bdi>{venue.name}</bdi>
        </p>
        <address className={styles.address}>
          <Paragraphs text={venue.address} />
        </address>
        {section.directions && <Paragraphs text={section.directions} className={styles.muted} />}
        {section.mapUrl && (
          <a
            className={styles.ghostButton}
            href={section.mapUrl}
            {...externalLinkProps(section.mapUrl)}
          >
            <Message context={context} id="location.openMap" />
          </a>
        )}
      </div>
    </Band>
  );
}

export function Gallery({ section, index }: SectionProps<'gallery'>) {
  return (
    <Band type="gallery" index={index} title={section.title} wide>
      <ul className={styles.gallery}>
        {section.images.map((image) => (
          <li key={image.src} className={styles.galleryItem}>
            <InvitationImage
              image={image}
              sizes="(min-width: 64rem) 20rem, (min-width: 48rem) 31vw, 46vw"
              className={styles.galleryImage}
            />
          </li>
        ))}
      </ul>
    </Band>
  );
}

export function Rsvp({ section, context, index }: SectionProps<'rsvp'>) {
  return (
    <Band type="rsvp" index={index} title={section.title}>
      {section.message && <Paragraphs text={section.message} className={styles.lead} />}
      {section.deadline && (
        <p className={styles.muted}>
          <Message context={context} id="rsvp.deadline" values={{ date: section.deadline.label }} />
        </p>
      )}
      <a
        className={styles.button}
        href={section.action.href}
        {...externalLinkProps(section.action.href)}
      >
        {section.action.label}
      </a>
    </Band>
  );
}

export function Closing({ section, context, index }: SectionProps<'closing'>) {
  return (
    <footer className={cx(styles.band, index % 2 === 1 && styles.tinted, styles.bandClosing)}>
      <div className={cx(styles.inner, styles.closing, motion.reveal)}>
        <Sprig className={cx(styles.ornament, styles.closingSprig)} />
        {section.message && <Paragraphs text={section.message} className={styles.lead} />}
        <p className={styles.farewell}>
          <Message context={context} id="template.closing.farewell" />
        </p>
        <p className={styles.signature} dir="auto">
          {section.signature ?? <CoupleNames context={context} />}
        </p>
      </div>
    </footer>
  );
}
