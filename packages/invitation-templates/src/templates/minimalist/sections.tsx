import {
  Countdown,
  countdownLabels,
  InvitationImage,
  Message,
  Paragraphs,
  type SectionProps,
} from '@everlune/invitation-react';
import { CoupleNames, externalLinkProps, motion } from '../../shared';
import styles from './minimalist.styles';

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

function Heading({ children }: { readonly children: string }) {
  return <h2 className={styles.heading}>{children}</h2>;
}

export function Hero({ section, context }: SectionProps<'hero'>) {
  const { event } = context;
  return (
    <header className={styles.hero}>
      <p className={cx(styles.kicker, motion.enter)}>
        <Message context={context} id="template.hero.kicker" />
      </p>
      <h1 className={cx(styles.names, motion.enter, motion.delay1)}>
        <CoupleNames
          context={context}
          nameClassName={styles.name}
          joinerClassName={styles.joiner}
        />
      </h1>
      {section.tagline && (
        <p className={cx(styles.tagline, motion.enter)} dir="auto">
          {section.tagline}
        </p>
      )}
      {(section.showDate || section.showVenue) && (
        <p className={cx(styles.heroMeta, motion.enter, motion.delay2)}>
          {section.showDate && <time dateTime={event.isoDate}>{event.dateLong}</time>}
          {section.showDate && section.showVenue && (
            <span className={styles.dot} aria-hidden="true" />
          )}
          {section.showVenue && <bdi>{event.venue.name}</bdi>}
        </p>
      )}
      {section.image && (
        <div className={cx(styles.heroImage, motion.enter, motion.delay3)}>
          <InvitationImage image={section.image} sizes="(min-width: 64rem) 56rem, 92vw" priority />
        </div>
      )}
    </header>
  );
}

export function Couple({ section, context }: SectionProps<'couple'>) {
  const partners = [
    { person: context.couple.partner1, profile: section.partner1 },
    { person: context.couple.partner2, profile: section.partner2 },
  ];
  return (
    <section className={cx(styles.section, motion.reveal)}>
      <Heading>{section.title}</Heading>
      {section.intro && <Paragraphs text={section.intro} className={styles.lead} />}
      <div className={styles.partners}>
        {partners.map(({ person, profile }) => (
          <figure key={person.fullName} className={styles.partner}>
            {profile.photo && (
              <InvitationImage
                image={profile.photo}
                sizes="(min-width: 48rem) 18rem, 70vw"
                className={styles.portrait}
              />
            )}
            <figcaption>
              <bdi className={styles.partnerName}>{person.fullName}</bdi>
              {person.family && (
                <span className={styles.family} dir="auto">
                  {person.family}
                </span>
              )}
              {profile.bio && <Paragraphs text={profile.bio} className={styles.muted} />}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function Story({ section }: SectionProps<'story'>) {
  return (
    <section className={cx(styles.section, motion.reveal)}>
      <Heading>{section.title}</Heading>
      <div className={styles.prose}>
        {section.paragraphs.map((paragraph, index) => (
          <Paragraphs key={index} text={paragraph} />
        ))}
      </div>
      {section.milestones.length > 0 && (
        <ol className={styles.milestones}>
          {section.milestones.map((milestone, index) => (
            <li key={index} className={styles.milestone}>
              <bdi className={styles.milestoneLabel}>{milestone.label}</bdi>
              <span className={styles.milestoneTitle} dir="auto">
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
    </section>
  );
}

export function CountdownSection({ section, context }: SectionProps<'countdown'>) {
  return (
    <section className={cx(styles.section, motion.reveal)}>
      <Heading>{section.title}</Heading>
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
    </section>
  );
}

export function Details({ section, context }: SectionProps<'details'>) {
  const { event } = context;
  return (
    <section className={cx(styles.section, motion.reveal)}>
      <Heading>{section.title}</Heading>
      <dl className={styles.facts}>
        <div className={styles.fact}>
          <dt>
            <Message context={context} id="details.date" />
          </dt>
          <dd>
            <time dateTime={event.isoDate}>{event.dateLong}</time>
          </dd>
        </div>
        <div className={styles.fact}>
          <dt>
            <Message context={context} id="details.time" />
          </dt>
          <dd>{section.timeLabel}</dd>
        </div>
        <div className={styles.fact}>
          <dt>
            <Message context={context} id="details.venue" />
          </dt>
          <dd>
            <bdi>{event.venue.name}</bdi>
          </dd>
        </div>
        {section.dressCode && (
          <div className={styles.fact}>
            <dt>
              <Message context={context} id="details.dressCode" />
            </dt>
            <dd dir="auto">{section.dressCode}</dd>
          </div>
        )}
      </dl>
      {section.notes && <Paragraphs text={section.notes} className={styles.muted} />}
      {section.calendarUrl && (
        <a className={styles.textLink} href={section.calendarUrl} download>
          <Message context={context} id="details.addToCalendar" />
        </a>
      )}
    </section>
  );
}

export function Schedule({ section }: SectionProps<'schedule'>) {
  return (
    <section className={cx(styles.section, motion.reveal)}>
      <Heading>{section.title}</Heading>
      <ol className={styles.schedule}>
        {section.items.map((item) => (
          <li key={`${item.time}-${item.title}`} className={styles.scheduleItem}>
            <time className={styles.scheduleTime} dateTime={item.time}>
              {item.timeLabel}
            </time>
            <span>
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
    </section>
  );
}

export function Location({ section, context }: SectionProps<'location'>) {
  const { venue } = context.event;
  return (
    <section className={cx(styles.section, motion.reveal)}>
      <Heading>{section.title}</Heading>
      <p className={styles.venueName}>
        <bdi>{venue.name}</bdi>
      </p>
      <address className={styles.address}>
        <Paragraphs text={venue.address} />
      </address>
      {section.directions && <Paragraphs text={section.directions} className={styles.muted} />}
      {section.mapUrl && (
        <a className={styles.textLink} href={section.mapUrl} {...externalLinkProps(section.mapUrl)}>
          <Message context={context} id="location.openMap" />
        </a>
      )}
    </section>
  );
}

export function Gallery({ section }: SectionProps<'gallery'>) {
  return (
    <section className={cx(styles.section, styles.wide)}>
      <Heading>{section.title}</Heading>
      <ul className={styles.gallery}>
        {section.images.map((image) => (
          <li key={image.src} className={cx(styles.galleryItem, motion.reveal)}>
            <InvitationImage image={image} sizes="(min-width: 64rem) 28rem, 46vw" />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Rsvp({ section, context }: SectionProps<'rsvp'>) {
  return (
    <section className={cx(styles.section, motion.reveal)}>
      <Heading>{section.title}</Heading>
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
    </section>
  );
}

export function Closing({ section, context }: SectionProps<'closing'>) {
  return (
    <footer className={cx(styles.closing, motion.reveal)}>
      {section.message && <Paragraphs text={section.message} className={styles.lead} />}
      <p className={styles.signature} dir="auto">
        {section.signature ?? <CoupleNames context={context} />}
      </p>
    </footer>
  );
}
