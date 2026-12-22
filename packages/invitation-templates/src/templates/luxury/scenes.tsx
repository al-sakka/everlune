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
  visuallyHiddenClass,
  type SceneHandle,
  type WorldScene,
  type WorldSceneProps,
} from '@everlune/invitation-react';
import { CoupleNames, externalLinkProps } from '../../shared';
import { chunk, initials, nameLength, pageText } from '../../shared/text';
import styles from './luxury.styles';
import { Corner, Crest, Divider } from './ornaments';

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

/** Characters per story page; Luxury sets larger type, so pages are a little shorter. */
const STORY_PAGE = 320;
/** Programme items per beat. */
const SCHEDULE_PAGE = 4;

const storyPages = (story: ResolvedSectionOf<'story'> | undefined) =>
  story ? story.paragraphs.flatMap((paragraph) => pageText(paragraph, STORY_PAGE)) : [];

/* ------------------------------------------------------------- atmosphere */

/** Warm radial glow behind the scene (back plane). */
function Glow({ scene }: { readonly scene: SceneHandle }) {
  return (
    <Plane scene={scene} depth="back">
      <Layer scene={scene} id="glow" decor className={styles.glow} />
    </Plane>
  );
}

/** Dust motes drifting in the foreground (front plane: strongest parallax). */
function Dust({ scene }: { readonly scene: SceneHandle }) {
  return (
    <Plane scene={scene} depth="front">
      <Layer scene={scene} id="dust" decor only="cinematic" className={styles.dust} />
    </Plane>
  );
}

/** Double gold frame with engraved corners, fixed to the screen. */
function Frame({ scene }: { readonly scene: SceneHandle }) {
  return (
    <Layer scene={scene} id="frame" decor only="cinematic" className={styles.frame}>
      <span className={styles.frameInner} />
      <Corner className={cx(styles.corner, styles.cornerTopStart)} />
      <Corner className={cx(styles.corner, styles.cornerTopEnd)} />
      <Corner className={cx(styles.corner, styles.cornerBottomStart)} />
      <Corner className={cx(styles.corner, styles.cornerBottomEnd)} />
    </Layer>
  );
}

function Sweep({ scene }: { readonly scene: SceneHandle }) {
  return <Layer scene={scene} id="sweep" decor only="cinematic" className={styles.sweep} />;
}

function Monogram({
  context,
  className,
}: Pick<WorldSceneProps, 'context'> & { readonly className?: string }) {
  const [a, b] = initials(context);
  return (
    <span className={cx(styles.monogram, className)}>
      {a}
      <span className={styles.monogramJoin}>&amp;</span>
      {b}
    </span>
  );
}

/* --------------------------------------------------------------- prologue */

function Prologue({ context, sections, scene }: WorldSceneProps) {
  const hero = sections.hero;
  const photo = hero?.image;
  const { event, couple } = context;
  const { dateParts } = event;
  const families = [couple.partner1.family, couple.partner2.family].filter(
    (family): family is string => family !== undefined,
  );
  return (
    <Scene scene={scene} className={cx(styles.scene, photo && styles.withPhoto)}>
      <Glow scene={scene} />
      <Plane scene={scene} depth="mid">
        {photo ? (
          <Layer scene={scene} id="portal" className={styles.portal}>
            <Photo
              image={photo}
              sizes="(min-aspect-ratio: 4/5) 30vw, 66vw"
              priority
              className={styles.arch}
            />
          </Layer>
        ) : (
          <Layer scene={scene} id="crest" decor className={styles.ornament}>
            <Crest className={styles.svg} />
          </Layer>
        )}
        <Layer scene={scene} id="eyebrow">
          <p className={styles.eyebrow}>
            <Message context={context} id="template.hero.honour" />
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
        {families.length > 0 && (
          <Layer scene={scene} id="families">
            <div className={styles.families}>
              {families.map((family) => (
                <p key={family} className={styles.family} dir="auto">
                  {family}
                </p>
              ))}
            </div>
          </Layer>
        )}
        {hero?.showDate && (
          <Layer scene={scene} id="date">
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
          </Layer>
        )}
        {hero?.showVenue && (
          <Layer scene={scene} id="venue">
            <p className={styles.heroVenue}>
              <bdi>{event.venue.name}</bdi>
            </p>
          </Layer>
        )}
      </Plane>
      <Dust scene={scene} />
      <Plane scene={scene} depth="screen">
        <Sweep scene={scene} />
        <Frame scene={scene} />
      </Plane>
    </Scene>
  );
}

/* -------------------------------------------------------------- countdown */

function CountdownScene({ context, sections, scene }: WorldSceneProps) {
  const countdown = sections.countdown;
  if (!countdown) return null;
  return (
    <Scene scene={scene} className={styles.scene}>
      <Glow scene={scene} />
      <Plane scene={scene} depth="back">
        <Layer scene={scene} id="numeral" decor only="cinematic" className={styles.numeral}>
          {context.event.dateParts.day}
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
        <Layer scene={scene} id="ornament" decor className={styles.ornament}>
          <Divider className={styles.svg} />
        </Layer>
        <Layer scene={scene} id="when">
          <p className={styles.smallCaps}>
            <time dateTime={context.event.isoDate}>{context.event.dateLong}</time>
          </p>
        </Layer>
      </Plane>
      <Dust scene={scene} />
    </Scene>
  );
}

/* ----------------------------------------------------------------- couple */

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
      <Glow scene={scene} />
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{couple.title}</h2>
        </Layer>
        <Layer scene={scene} id="blessing">
          <p className={styles.smallCaps}>
            <Message context={context} id="template.couple.with" />
          </p>
        </Layer>
        {couple.intro && (
          <Layer scene={scene} id="intro">
            <Paragraphs text={couple.intro} className={styles.lead} />
          </Layer>
        )}
        <Layer scene={scene} id="ampersand" decor only="cinematic" className={styles.ampersand}>
          &amp;
        </Layer>
        {partners.map(({ person, profile, letter }, index) => (
          <div key={person.fullName} className={styles.group}>
            <Layer scene={scene} id={`portrait-${String(index + 1)}`}>
              <Photo
                image={profile.photo}
                className={styles.oval}
                sizes="(min-aspect-ratio: 4/5) 18vw, 56vw"
                fallback={<span className={styles.initial}>{letter}</span>}
              />
            </Layer>
            <Layer scene={scene} id={`about-${String(index + 1)}`}>
              <h3 className={styles.partnerName}>
                <bdi>{person.fullName}</bdi>
              </h3>
              {person.family && (
                <p className={styles.smallCaps} dir="auto">
                  {person.family}
                </p>
              )}
              {profile.bio && <Paragraphs text={profile.bio} className={styles.muted} />}
            </Layer>
          </div>
        ))}
      </Plane>
      <Dust scene={scene} />
    </Scene>
  );
}

/* ------------------------------------------------------------------ story */

function Story({ sections, scene }: WorldSceneProps) {
  const story = sections.story;
  if (!story) return null;
  const pages = storyPages(story);
  const { milestones } = story;
  const solo = pages.length === 0 || milestones.length === 0 ? '-solo' : '';
  return (
    <Scene scene={scene} className={styles.scene}>
      <Glow scene={scene} />
      {milestones.length > 0 && (
        <Plane scene={scene} depth="back">
          {milestones.map((milestone, index) => (
            <Layer
              key={`k${String(index)}`}
              scene={scene}
              id={`mark${solo}`}
              beat={index}
              of={milestones.length}
              decor
              only="cinematic"
              className={styles.mark}
            >
              {milestone.label}
            </Layer>
          ))}
        </Plane>
      )}
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{story.title}</h2>
        </Layer>
        <Layer scene={scene} id="ornament" decor className={styles.ornament}>
          <Divider className={styles.svg} />
        </Layer>
        {pages.map((page, index) => (
          <Layer
            key={`p${String(index)}`}
            scene={scene}
            id={`chapter${solo}`}
            beat={index}
            of={pages.length}
          >
            <p className={styles.prose} dir="auto">
              {page}
            </p>
          </Layer>
        ))}
        {milestones.length > 0 && (
          <ol className={styles.list}>
            {milestones.map((milestone, index) => (
              <li key={`m${String(index)}`} className={styles.group}>
                {milestone.photo && (
                  <Layer
                    scene={scene}
                    id={`moment-photo${solo}`}
                    beat={index}
                    of={milestones.length}
                  >
                    {/* The frame lives inside the layer's animated content so it leaves with
                        the photo (a class on the layer box would stay on stage). */}
                    <div className={cx(styles.portal, styles.fill)}>
                      <Photo
                        image={milestone.photo}
                        sizes="(min-aspect-ratio: 4/5) 22vw, 58vw"
                        className={styles.arch}
                      />
                    </div>
                  </Layer>
                )}
                <Layer
                  scene={scene}
                  id={`moment${milestone.photo ? '-pictured' : ''}${solo}`}
                  beat={index}
                  of={milestones.length}
                >
                  <bdi className={styles.momentLabel}>{milestone.label}</bdi>
                  <h3 className={styles.momentTitle} dir="auto">
                    {milestone.title}
                  </h3>
                  {milestone.text && <Paragraphs text={milestone.text} className={styles.muted} />}
                </Layer>
              </li>
            ))}
          </ol>
        )}
      </Plane>
      <Dust scene={scene} />
    </Scene>
  );
}

/* --------------------------------------------------------------- ceremony */

function Ceremony({ context, sections, scene }: WorldSceneProps) {
  const details = sections.details;
  if (!details) return null;
  const { event } = context;
  const { dateParts } = event;
  return (
    <Scene scene={scene} className={styles.scene}>
      <Glow scene={scene} />
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="card" decor className={styles.card}>
          <span className={styles.frameInner} />
        </Layer>
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{details.title}</h2>
        </Layer>
        <Layer scene={scene} id="date">
          <dl className={styles.facts}>
            <div className={styles.fact}>
              <dt className={visuallyHiddenClass}>
                <Message context={context} id="details.date" />
              </dt>
              <dd>
                <time dateTime={event.isoDate} className={visuallyHiddenClass}>
                  {event.dateLong}
                </time>
                <span className={styles.dateParts} aria-hidden="true">
                  <span className={styles.dateSide}>{dateParts.weekday}</span>
                  <span className={styles.dateDay}>{dateParts.day}</span>
                  <span className={styles.dateSide}>
                    {dateParts.month} {dateParts.year}
                  </span>
                </span>
              </dd>
            </div>
            <div className={styles.fact}>
              <dt>
                <Message context={context} id="details.time" />
              </dt>
              <dd>{details.timeLabel}</dd>
            </div>
            <div className={styles.fact}>
              <dt>
                <Message context={context} id="details.venue" />
              </dt>
              <dd>
                <bdi>{event.venue.name}</bdi>
              </dd>
            </div>
          </dl>
        </Layer>
        <Layer scene={scene} id="extra">
          {details.dressCode && (
            <p className={styles.dress}>
              <span className={styles.smallCaps}>
                <Message context={context} id="details.dressCode" />
              </span>{' '}
              <span dir="auto">{details.dressCode}</span>
            </p>
          )}
          {details.notes && <Paragraphs text={details.notes} className={styles.muted} />}
          {details.calendarUrl && (
            <a className={styles.textLink} href={details.calendarUrl} download>
              <Message context={context} id="details.addToCalendar" />
            </a>
          )}
        </Layer>
      </Plane>
      <Plane scene={scene} depth="screen">
        <Sweep scene={scene} />
      </Plane>
    </Scene>
  );
}

/* --------------------------------------------------------------- schedule */

function Schedule({ sections, scene }: WorldSceneProps) {
  const schedule = sections.schedule;
  if (!schedule) return null;
  const pages = chunk(schedule.items, SCHEDULE_PAGE);
  return (
    <Scene scene={scene} className={styles.scene}>
      <Glow scene={scene} />
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{schedule.title}</h2>
        </Layer>
        <Layer scene={scene} id="ornament" decor className={styles.ornament}>
          <Divider className={styles.svg} />
        </Layer>
        <Layer scene={scene} id="spine" decor only="cinematic" className={styles.spine} />
        {pages.map((items, index) => (
          <Layer key={index} scene={scene} id="items" beat={index}>
            <ol className={styles.program} start={index * SCHEDULE_PAGE + 1}>
              {items.map((item) => (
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
          </Layer>
        ))}
      </Plane>
      <Dust scene={scene} />
    </Scene>
  );
}

/* ------------------------------------------------------------------ venue */

function Venue({ context, sections, scene }: WorldSceneProps) {
  const location = sections.location;
  if (!location) return null;
  const { venue } = context.event;
  return (
    <Scene scene={scene} className={styles.scene}>
      <Glow scene={scene} />
      <Plane scene={scene} depth="back">
        <Layer scene={scene} id="horizon" decor className={styles.horizon} />
      </Plane>
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{location.title}</h2>
        </Layer>
        <Layer scene={scene} id="crest" decor className={styles.ornament}>
          <Crest className={styles.svg} />
        </Layer>
        <Layer scene={scene} id="place">
          <p className={styles.venueName}>
            <bdi>{venue.name}</bdi>
          </p>
          <address className={styles.address}>
            <Paragraphs text={venue.address} />
          </address>
        </Layer>
        <Layer scene={scene} id="directions">
          {location.directions && (
            <Paragraphs text={location.directions} className={styles.muted} />
          )}
          {location.mapUrl && (
            <a
              className={styles.button}
              href={location.mapUrl}
              {...externalLinkProps(location.mapUrl)}
            >
              <Message context={context} id="location.openMap" />
            </a>
          )}
        </Layer>
      </Plane>
      <Dust scene={scene} />
    </Scene>
  );
}

/* ---------------------------------------------------------------- gallery */

function Gallery({ sections, scene }: WorldSceneProps) {
  const gallery = sections.gallery;
  if (!gallery) return null;
  return (
    <Scene scene={scene} className={styles.scene}>
      <Glow scene={scene} />
      <Plane scene={scene} depth="screen">
        <Layer scene={scene} id="heading">
          <h2 className={styles.heading}>{gallery.title}</h2>
        </Layer>
      </Plane>
      <Plane scene={scene} depth="mid">
        <ul className={styles.list}>
          {gallery.images.map((image, index) => (
            <li key={image.src} className={styles.group}>
              <Layer scene={scene} id="photo" beat={index}>
                <Photo
                  image={image}
                  fit="contain"
                  className={styles.plate}
                  sizes="(min-aspect-ratio: 4/5) 46vw, 88vw"
                />
              </Layer>
            </li>
          ))}
        </ul>
      </Plane>
      <Dust scene={scene} />
    </Scene>
  );
}

/* ----------------------------------------------------------------- finale */

function Finale({ context, sections, scene }: WorldSceneProps) {
  const { rsvp, closing } = sections;
  return (
    <Scene scene={scene} className={styles.scene}>
      <Glow scene={scene} />
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="crest" decor className={styles.ornament}>
          <Crest className={styles.svg} />
        </Layer>
        {rsvp && (
          <Layer scene={scene} id="reply" className={styles.reply}>
            <h2 className={styles.heading}>{rsvp.title}</h2>
            {rsvp.message && <Paragraphs text={rsvp.message} className={styles.lead} />}
            {rsvp.deadline && (
              <p className={styles.smallCaps}>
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
        <Layer scene={scene} id={rsvp ? 'farewell' : 'farewell-solo'}>
          <footer className={styles.closing}>
            {!rsvp && !closing && <Monogram context={context} className={styles.signatureMark} />}
            {closing?.message && <Paragraphs text={closing.message} className={styles.lead} />}
            <p className={styles.smallCaps}>
              <Message context={context} id="template.closing.farewell" />
            </p>
            <p className={styles.signature} dir="auto">
              {closing?.signature ?? <CoupleNames context={context} />}
            </p>
          </footer>
        </Layer>
      </Plane>
      <Dust scene={scene} />
      <Plane scene={scene} depth="screen">
        <Sweep scene={scene} />
        <Frame scene={scene} />
      </Plane>
    </Scene>
  );
}

/* ----------------------------------------------------------- registration */

export const luxuryScenes: readonly WorldScene[] = [
  { id: 'prologue', covers: ['hero'], when: (s) => !s.hero?.image, Component: Prologue },
  {
    id: 'prologue-photo',
    covers: ['hero'],
    when: (s) => Boolean(s.hero?.image),
    Component: Prologue,
  },
  { id: 'countdown', covers: ['countdown'], Component: CountdownScene },
  { id: 'couple', covers: ['couple'], when: (s) => Boolean(s.couple?.intro), Component: Couple },
  {
    id: 'couple-brief',
    covers: ['couple'],
    when: (s) => Boolean(s.couple && !s.couple.intro),
    Component: Couple,
  },
  {
    id: 'story',
    covers: ['story'],
    beats: (s) => storyPages(s.story).length + (s.story?.milestones.length ?? 0),
    Component: Story,
  },
  { id: 'ceremony', covers: ['details'], Component: Ceremony },
  {
    id: 'schedule',
    covers: ['schedule'],
    beats: (s) => Math.ceil((s.schedule?.items.length ?? 0) / SCHEDULE_PAGE),
    Component: Schedule,
  },
  { id: 'venue', covers: ['location'], Component: Venue },
  {
    id: 'gallery',
    covers: ['gallery'],
    beats: (s) => s.gallery?.images.length ?? 0,
    Component: Gallery,
  },
  // The finale always plays: it carries the closing farewell even without RSVP or closing data.
  { id: 'finale', covers: ['rsvp', 'closing'], when: () => true, Component: Finale },
];
