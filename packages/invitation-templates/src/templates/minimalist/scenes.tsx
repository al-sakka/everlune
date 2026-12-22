import type { ResolvedSectionOf } from '@everlune/invitation-core';
import {
  Countdown,
  countdownLabels,
  Layer,
  Message,
  Paragraphs,
  Photo,
  Plane,
  Scene,
  type WorldScene,
  type WorldSceneProps,
} from '@everlune/invitation-react';
import type { ReactNode } from 'react';
import { CoupleNames, externalLinkProps } from '../../shared';
import { chunk, initials, nameLength, pageText } from '../../shared/text';
import styles from './minimalist.styles';

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

/** Characters per story page: about what reads comfortably in one look on a phone. */
const STORY_PAGE = 360;
/** Programme items per beat. */
const SCHEDULE_PAGE = 4;

const storyPages = (story: ResolvedSectionOf<'story'> | undefined) =>
  story ? story.paragraphs.flatMap((paragraph) => pageText(paragraph, STORY_PAGE)) : [];

/**
 * Large outlined display type drawn as SVG text. The frame has fixed proportions, so when the
 * web font arrives the glyphs change inside it without moving anything (no layout shift).
 */
function Outline({
  width,
  height,
  children,
}: {
  width: number;
  height: number;
  children: ReactNode;
}) {
  return (
    <svg
      className={styles.outline}
      viewBox={`0 0 ${String(width)} ${String(height)}`}
      aria-hidden="true"
      focusable="false"
    >
      <text x="50%" y="54%" dominantBaseline="middle" textAnchor="middle" fontSize={height * 0.86}>
        {children}
      </text>
    </svg>
  );
}

function Monogram({ context }: Pick<WorldSceneProps, 'context'>) {
  const [a, b] = initials(context);
  return (
    <Outline width={300} height={120}>
      {a}
      <tspan className={styles.monogramJoin} fontSize={52} dx={6} dy={-8}>
        &amp;
      </tspan>
      <tspan dx={6} dy={8}>
        {b}
      </tspan>
    </Outline>
  );
}

/* ------------------------------------------------------------------ opening */

function Opening({ context, sections, scene }: WorldSceneProps) {
  const hero = sections.hero;
  const photo = hero?.image;
  const { event } = context;
  return (
    <Scene scene={scene} className={cx(styles.scene, photo && styles.withPhoto)}>
      <Plane scene={scene} depth="screen">
        <Layer scene={scene} id="frame" decor only="cinematic" className={styles.frame} />
        <Layer scene={scene} id="cue" decor only="cinematic" className={styles.cue}>
          <span className={styles.cueLine} />
        </Layer>
      </Plane>
      <Plane scene={scene} depth="back">
        <Layer scene={scene} id="monogram" decor>
          <Monogram context={context} />
        </Layer>
      </Plane>
      <Plane scene={scene} depth="mid">
        {photo && (
          <Layer scene={scene} id="photo" className={styles.plate}>
            <Photo image={photo} sizes="(min-aspect-ratio: 4/5) 40vw, 90vw" priority />
          </Layer>
        )}
        <Layer scene={scene} id="kicker">
          <p className={styles.kicker}>
            <Message context={context} id="template.hero.kicker" />
          </p>
        </Layer>
        <Layer scene={scene} id="names">
          <h1 className={styles.names} data-length={nameLength(context)}>
            <CoupleNames
              context={context}
              nameClassName={styles.name}
              joinerClassName={styles.joiner}
            />
          </h1>
        </Layer>
        {hero && (hero.showDate || hero.showVenue) && (
          <Layer scene={scene} id="meta">
            <p className={styles.meta}>
              {hero.showDate && <time dateTime={event.isoDate}>{event.dateLong}</time>}
              {hero.showDate && hero.showVenue && (
                <span className={styles.dot} aria-hidden="true" />
              )}
              {hero.showVenue && <bdi>{event.venue.name}</bdi>}
            </p>
          </Layer>
        )}
        {hero?.tagline && (
          <Layer scene={scene} id="tagline">
            <p className={styles.tagline} dir="auto">
              {hero.tagline}
            </p>
          </Layer>
        )}
      </Plane>
    </Scene>
  );
}

/* ------------------------------------------------------------------- couple */

function Couple({ context, sections, scene }: WorldSceneProps) {
  const couple = sections.couple;
  if (!couple) return null;
  const [a, b] = initials(context);
  const partners = [
    { person: context.couple.partner1, profile: couple.partner1, letter: a },
    { person: context.couple.partner2, profile: couple.partner2, letter: b },
  ] as const;
  return (
    <Scene scene={scene} className={styles.scene}>
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{couple.title}</h2>
        </Layer>
        {couple.intro && (
          <Layer scene={scene} id="intro">
            <Paragraphs text={couple.intro} className={styles.lead} />
          </Layer>
        )}
        <Layer scene={scene} id="ampersand" decor className={styles.bigJoin}>
          &amp;
        </Layer>
        {partners.map(({ person, profile, letter }, index) => (
          <div key={person.fullName} className={styles.partner}>
            <Layer scene={scene} id={`photo-${String(index + 1)}`}>
              <Photo
                className={styles.portrait}
                image={profile.photo}
                sizes="(min-aspect-ratio: 4/5) 20vw, 60vw"
                fallback={<span className={styles.initial}>{letter}</span>}
              />
            </Layer>
            <Layer scene={scene} id={`about-${String(index + 1)}`}>
              <h3 className={styles.partnerName}>
                <bdi>{person.fullName}</bdi>
              </h3>
              {person.family && (
                <p className={styles.family} dir="auto">
                  {person.family}
                </p>
              )}
              {profile.bio && <Paragraphs text={profile.bio} className={styles.bio} />}
            </Layer>
          </div>
        ))}
      </Plane>
    </Scene>
  );
}

/* -------------------------------------------------------------------- story */

function Story({ sections, scene }: WorldSceneProps) {
  const story = sections.story;
  if (!story) return null;
  const pages = storyPages(story);
  const { milestones } = story;
  const solo = pages.length === 0 || milestones.length === 0 ? '-solo' : '';
  return (
    <Scene scene={scene} className={styles.scene}>
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{story.title}</h2>
        </Layer>
        <Layer scene={scene} id="rule" decor className={styles.rule} />
        {pages.map((page, index) => (
          <Layer
            key={`p${String(index)}`}
            scene={scene}
            id={`para${solo}`}
            beat={index}
            of={pages.length}
          >
            <p className={styles.prose} dir="auto">
              {page}
            </p>
          </Layer>
        ))}
        {milestones.length > 0 && (
          <ol className={styles.milestones}>
            {milestones.map((milestone, index) => {
              const pictured = milestone.photo ? '-pictured' : '';
              return (
                <li key={`m${String(index)}`} className={styles.milestone}>
                  {milestone.photo && (
                    <Layer
                      scene={scene}
                      id={`moment-photo${solo}`}
                      beat={index}
                      of={milestones.length}
                    >
                      {/* The frame sits inside the layer so it is revealed with the photo. */}
                      <div className={cx(styles.plate, styles.momentPlate)}>
                        <Photo image={milestone.photo} sizes="(min-aspect-ratio: 4/5) 24vw, 60vw" />
                      </div>
                    </Layer>
                  )}
                  <Layer
                    scene={scene}
                    id={`year${pictured}${solo}`}
                    beat={index}
                    of={milestones.length}
                  >
                    <bdi className={styles.year}>{milestone.label}</bdi>
                  </Layer>
                  <Layer
                    scene={scene}
                    id={`milestone${pictured}${solo}`}
                    beat={index}
                    of={milestones.length}
                  >
                    <h3 className={styles.milestoneTitle} dir="auto">
                      {milestone.title}
                    </h3>
                    {milestone.text && (
                      <Paragraphs text={milestone.text} className={styles.muted} />
                    )}
                  </Layer>
                </li>
              );
            })}
          </ol>
        )}
      </Plane>
    </Scene>
  );
}

/* ---------------------------------------------------------------- countdown */

function CountdownScene({ context, sections, scene }: WorldSceneProps) {
  const countdown = sections.countdown;
  if (!countdown) return null;
  return (
    <Scene scene={scene} className={styles.scene}>
      <Plane scene={scene} depth="back">
        <Layer scene={scene} id="numeral" decor>
          <Outline width={200} height={140}>
            {context.event.dateParts.day}
          </Outline>
        </Layer>
      </Plane>
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{countdown.title}</h2>
        </Layer>
        <Layer scene={scene} id="timer">
          <Countdown
            targetEpochMs={countdown.targetEpochMs}
            intlLocale={context.locale.intlLocale}
            showSeconds={countdown.showSeconds}
            labels={countdownLabels(context)}
            classNames={{
              root: styles.countdown,
              unit: styles.countdownUnit,
              value: styles.countdownValue,
              label: styles.countdownLabel,
              message: styles.lead,
            }}
          />
        </Layer>
        <Layer scene={scene} id="date">
          <p className={styles.muted}>
            <time dateTime={context.event.isoDate}>{context.event.dateLong}</time>
          </p>
        </Layer>
      </Plane>
    </Scene>
  );
}

/* -------------------------------------------------------------- celebration */

function Celebration({ context, sections, scene }: WorldSceneProps) {
  const { details, location } = sections;
  const { event } = context;
  const { venue } = event;
  return (
    <Scene scene={scene} className={styles.scene}>
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{details?.title ?? location?.title}</h2>
        </Layer>
        {details && (
          <Layer scene={scene} id="when">
            <dl className={styles.facts}>
              <div className={styles.fact}>
                <dt>
                  <Message context={context} id="details.date" />
                </dt>
                <dd className={styles.factBig}>
                  <time dateTime={event.isoDate}>{event.dateLong}</time>
                </dd>
              </div>
              <div className={styles.fact}>
                <dt>
                  <Message context={context} id="details.time" />
                </dt>
                <dd>{details.timeLabel}</dd>
              </div>
              {details.dressCode && (
                <div className={styles.fact}>
                  <dt>
                    <Message context={context} id="details.dressCode" />
                  </dt>
                  <dd dir="auto">{details.dressCode}</dd>
                </div>
              )}
            </dl>
            {details.notes && <Paragraphs text={details.notes} className={styles.muted} />}
            {details.calendarUrl && (
              <a className={styles.textLink} href={details.calendarUrl} download>
                <Message context={context} id="details.addToCalendar" />
              </a>
            )}
          </Layer>
        )}
        {details && location && (
          <Layer scene={scene} id="divider" decor only="cinematic" className={styles.divider} />
        )}
        <Layer scene={scene} id="where">
          {location && details && <h3 className={styles.subheading}>{location.title}</h3>}
          <p className={styles.venue}>
            <bdi>{venue.name}</bdi>
          </p>
          <address className={styles.address}>
            <Paragraphs text={venue.address} />
          </address>
          {location?.directions && (
            <Paragraphs text={location.directions} className={styles.muted} />
          )}
          {location?.mapUrl && (
            <a
              className={styles.textLink}
              href={location.mapUrl}
              {...externalLinkProps(location.mapUrl)}
            >
              <Message context={context} id="location.openMap" />
            </a>
          )}
        </Layer>
      </Plane>
    </Scene>
  );
}

/* ----------------------------------------------------------------- schedule */

function Schedule({ sections, scene }: WorldSceneProps) {
  const schedule = sections.schedule;
  if (!schedule) return null;
  const pages = chunk(schedule.items, SCHEDULE_PAGE);
  return (
    <Scene scene={scene} className={styles.scene}>
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{schedule.title}</h2>
        </Layer>
        {pages.map((items, index) => (
          <Layer key={index} scene={scene} id="items" beat={index}>
            <ol className={styles.schedule} start={index * SCHEDULE_PAGE + 1}>
              {items.map((item) => (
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
          </Layer>
        ))}
      </Plane>
    </Scene>
  );
}

/* ------------------------------------------------------------------ gallery */

function Gallery({ sections, scene }: WorldSceneProps) {
  const gallery = sections.gallery;
  if (!gallery) return null;
  const { images } = gallery;
  const even = images.filter((_, index) => index % 2 === 0);
  const odd = images.filter((_, index) => index % 2 === 1);
  return (
    <Scene scene={scene} className={styles.scene}>
      <Plane scene={scene} depth="screen">
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{gallery.title}</h2>
        </Layer>
      </Plane>
      <Plane scene={scene} depth="mid">
        <ul className={styles.gallery}>
          {images.map((image, index) => {
            const side = index % 2 === 0 ? 'a' : 'b';
            const beat = Math.floor(index / 2);
            return (
              <li key={image.src} className={styles.galleryItem}>
                <Layer
                  scene={scene}
                  id={`photo-${side}`}
                  beat={beat}
                  of={side === 'a' ? even.length : odd.length}
                >
                  <Photo
                    image={image}
                    fit="contain"
                    className={styles.galleryPhoto}
                    sizes="(min-aspect-ratio: 4/5) 34vw, 84vw"
                  />
                </Layer>
              </li>
            );
          })}
        </ul>
      </Plane>
    </Scene>
  );
}

/* --------------------------------------------------------------- invitation */

function Invitation({ context, sections, scene }: WorldSceneProps) {
  const { rsvp, closing } = sections;
  return (
    <Scene scene={scene} className={styles.scene}>
      <Plane scene={scene} depth="screen">
        <Layer scene={scene} id="frame" decor only="cinematic" className={styles.frame} />
      </Plane>
      <Plane scene={scene} depth="mid">
        {rsvp && (
          <Layer scene={scene} id="reply" className={styles.reply}>
            <h2 className={styles.heading}>{rsvp.title}</h2>
            {rsvp.message && <Paragraphs text={rsvp.message} className={styles.lead} />}
            {rsvp.deadline && (
              <p className={styles.muted}>
                <Message
                  context={context}
                  id="rsvp.deadline"
                  values={{ date: rsvp.deadline.label }}
                />
              </p>
            )}
            <a
              className={styles.button}
              href={rsvp.action.href}
              {...externalLinkProps(rsvp.action.href)}
            >
              {rsvp.action.label}
            </a>
          </Layer>
        )}
        {closing && (
          <Layer scene={scene} id="closing">
            <footer className={styles.closing}>
              {closing.message && <Paragraphs text={closing.message} className={styles.lead} />}
              <p className={styles.signature} dir="auto">
                {closing.signature ?? <CoupleNames context={context} />}
              </p>
            </footer>
          </Layer>
        )}
      </Plane>
    </Scene>
  );
}

/* ------------------------------------------------------------- registration */

export const minimalistScenes: readonly WorldScene[] = [
  { id: 'opening', covers: ['hero'], when: (s) => !s.hero?.image, Component: Opening },
  {
    id: 'opening-photo',
    covers: ['hero'],
    when: (s) => Boolean(s.hero?.image),
    Component: Opening,
  },
  { id: 'couple', covers: ['couple'], Component: Couple },
  {
    id: 'story',
    covers: ['story'],
    beats: (s) => storyPages(s.story).length + (s.story?.milestones.length ?? 0),
    Component: Story,
  },
  { id: 'countdown', covers: ['countdown'], Component: CountdownScene },
  { id: 'celebration', covers: ['details', 'location'], Component: Celebration },
  {
    id: 'schedule',
    covers: ['schedule'],
    beats: (s) => Math.ceil((s.schedule?.items.length ?? 0) / SCHEDULE_PAGE),
    Component: Schedule,
  },
  {
    id: 'gallery',
    covers: ['gallery'],
    beats: (s) => Math.ceil((s.gallery?.images.length ?? 0) / 2),
    Component: Gallery,
  },
  { id: 'invitation', covers: ['rsvp', 'closing'], Component: Invitation },
];
