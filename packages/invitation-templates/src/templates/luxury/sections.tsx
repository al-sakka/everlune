import {
  Countdown,
  countdownLabels,
  InvitationImage,
  Message,
  Paragraphs,
  visuallyHiddenClass,
  type SectionProps,
} from '@everlune/invitation-react';
import { CoupleNames, externalLinkProps, motion } from '../../shared';
import styles from './luxury.styles';
import { Corner, Crest } from './ornaments';

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

function Heading({ children }: { readonly children: string }) {
  return <h2 className={styles.heading}>{children}</h2>;
}

/** Four engraved corners for a framed panel (positioned and mirrored in CSS). */
export function Corners() {
  return (
    <>
      <Corner className={cx(styles.corner, styles.cornerTopStart, styles.ornament)} />
      <Corner className={cx(styles.corner, styles.cornerTopEnd, styles.ornament)} />
      <Corner className={cx(styles.corner, styles.cornerBottomStart, styles.ornament)} />
      <Corner className={cx(styles.corner, styles.cornerBottomEnd, styles.ornament)} />
    </>
  );
}

export function Hero({ section, context }: SectionProps<'hero'>) {
  const { event, couple } = context;
  const { dateParts } = event;
  const families = [couple.partner1.family, couple.partner2.family].filter(
    (f): f is string => f !== undefined,
  );
  return (
    <header className={styles.hero}>
      {section.image && (
        <div className={styles.heroMedia}>
          <InvitationImage
            image={section.image}
            sizes="100vw"
            priority
            className={styles.heroImage}
          />
        </div>
      )}
      <div className={styles.heroFrame} aria-hidden="true" />
      <Corners />

      <div className={styles.heroContent}>
        {!section.image && <Crest className={cx(styles.crest, styles.ornament, motion.enter)} />}
        <p className={cx(styles.eyebrow, motion.enter)}>
          <Message context={context} id="template.hero.honour" />
        </p>
        <h1 className={cx(styles.names, motion.enter, motion.delay1)}>
          <CoupleNames
            context={context}
            nameClassName={styles.name}
            joinerClassName={styles.joiner}
          />
        </h1>
        {families.length > 0 && (
          <div className={cx(styles.families, motion.enter, motion.delay1)}>
            {families.map((family) => (
              <p key={family} className={styles.family} dir="auto">
                {family}
              </p>
            ))}
          </div>
        )}
        {section.tagline && (
          <p className={cx(styles.tagline, motion.enter, motion.delay2)} dir="auto">
            {section.tagline}
          </p>
        )}
        {section.showDate && (
          <div className={cx(styles.dateBlock, motion.enter, motion.delay2)}>
            <time dateTime={`${event.isoDate}T${event.startTime}`} className={visuallyHiddenClass}>
              {event.dateLong}, {event.startTimeLabel}
            </time>
            <div className={styles.dateParts} aria-hidden="true">
              <span className={styles.dateSide}>{dateParts.weekday}</span>
              <span className={styles.dateDay}>{dateParts.day}</span>
              <span className={styles.dateSide}>
                {dateParts.month} {dateParts.year}
              </span>
            </div>
            <p className={styles.dateTime} aria-hidden="true">
              <Message
                context={context}
                id="template.date.at"
                values={{ time: event.startTimeLabel }}
              />
            </p>
          </div>
        )}
        {section.showVenue && (
          <p className={cx(styles.heroVenue, motion.enter, motion.delay3)}>
            <bdi>{event.venue.name}</bdi>
          </p>
        )}
      </div>
    </header>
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
    </section>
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
      <p className={styles.smallCaps}>
        <Message context={context} id="template.couple.with" />
      </p>
      {section.intro && <Paragraphs text={section.intro} className={styles.lead} />}
      <div className={styles.partners}>
        {partners.map(({ person, profile }) => (
          <figure key={person.fullName} className={styles.partner}>
            {profile.photo && (
              <div className={styles.portraitFrame}>
                <InvitationImage
                  image={profile.photo}
                  sizes="(min-width: 48rem) 16rem, 60vw"
                  className={styles.portrait}
                />
              </div>
            )}
            <figcaption className={styles.partnerCaption}>
              <h3 className={styles.partnerName}>
                <bdi>{person.fullName}</bdi>
              </h3>
              {person.family && (
                <span className={styles.smallCaps} dir="auto">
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
        <ol className={styles.timeline}>
          {section.milestones.map((milestone, index) => (
            <li key={index} className={styles.milestone}>
              <span className={styles.milestoneLabel} dir="auto">
                {milestone.label}
              </span>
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
        <a className={styles.buttonOutline} href={section.calendarUrl} download>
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
      <ol className={styles.program}>
        {section.items.map((item) => (
          <li key={`${item.time}-${item.title}`} className={styles.programItem}>
            <time className={styles.programTime} dateTime={item.time}>
              {item.timeLabel}
            </time>
            <span className={styles.programMark} aria-hidden="true" />
            <span className={styles.programBody}>
              <span className={styles.programTitle} dir="auto">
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
        <a
          className={styles.buttonOutline}
          href={section.mapUrl}
          {...externalLinkProps(section.mapUrl)}
        >
          <Message context={context} id="location.openMap" />
        </a>
      )}
    </section>
  );
}

export function Gallery({ section }: SectionProps<'gallery'>) {
  return (
    <section className={cx(styles.section, styles.sectionWide)}>
      <Heading>{section.title}</Heading>
      <ul className={styles.gallery}>
        {section.images.map((image, index) => (
          <li
            key={image.src}
            className={cx(styles.galleryItem, index === 0 && styles.galleryFeature, motion.reveal)}
          >
            <InvitationImage
              image={image}
              sizes={
                index === 0 ? '(min-width: 64rem) 40rem, 86vw' : '(min-width: 64rem) 20rem, 43vw'
              }
            />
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
        <p className={styles.smallCaps}>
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
    <footer className={cx(styles.section, styles.closing, motion.reveal)}>
      <p className={styles.smallCaps}>
        <Message context={context} id="template.closing.farewell" />
      </p>
      {section.message && <Paragraphs text={section.message} className={styles.lead} />}
      <p className={styles.signature} dir="auto">
        {section.signature ?? <CoupleNames context={context} />}
      </p>
      <Crest className={cx(styles.crest, styles.ornament)} />
    </footer>
  );
}
