import type { ResolvedSectionOf } from '@everlune/invitation-core';
import {
  GiftIdeas,
  Countdown,
  countdownLabels,
  Layer,
  Message,
  Paragraphs,
  Photo,
  Plane,
  Scene,
  type SceneHandle,
  type WorldScene,
  type WorldSceneProps,
} from '@everlune/invitation-react';
import { CoupleNames, externalLinkProps, RsvpAction } from '../../shared';
import { chunk, initials, nameLength, pageText } from '../../shared/text';
import styles from './voyage.styles';
import {
  Cloud,
  Compass,
  Divider,
  Flight,
  LuggageTag,
  PaperPlane,
  Postmark,
  Route,
  Skyline,
} from './ornaments';
import { PLANES } from './world';

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

/** Characters per story page. */
const STORY_PAGE = 340;
/** Programme items per beat. */
const SCHEDULE_PAGE = 4;

const storyPages = (story: ResolvedSectionOf<'story'> | undefined) =>
  story ? story.paragraphs.flatMap((paragraph) => pageText(paragraph, STORY_PAGE)) : [];

/** Paper planes gliding past on the front plane (cinematic only: pure motion). */
function Planes({ scene }: { scene: SceneHandle }) {
  return (
    <Plane scene={scene} depth="front" className={styles.passThrough}>
      {Array.from({ length: PLANES }, (_, index) => (
        <Layer
          key={index}
          scene={scene}
          id={`mote-${String(index + 1)}`}
          decor
          only="cinematic"
          className={styles.mote}
        />
      ))}
    </Plane>
  );
}

/** Two skylines along the foot of the stage: the city left behind and the one ahead. */
function Ground({ scene }: { scene: SceneHandle }) {
  return (
    <Plane scene={scene} depth="back" className={styles.passThrough}>
      <Layer scene={scene} id="ground-1" decor className={styles.ground}>
        <Skyline className={styles.ornament} />
      </Layer>
      <Layer scene={scene} id="ground-2" decor className={styles.ground}>
        <Skyline className={styles.ornament} />
      </Layer>
    </Plane>
  );
}

function Heading({ children }: { children: string }) {
  return (
    <>
      <Divider className={styles.divider} />
      <h2 className={styles.heading}>{children}</h2>
    </>
  );
}

/* ------------------------------------------------------------------ opening */

function Opening({ context, sections, scene }: WorldSceneProps) {
  const hero = sections.hero;
  const photo = hero?.image;
  const { event } = context;
  return (
    <Scene scene={scene} className={cx(styles.scene, photo && styles.withPhoto)}>
      <Ground scene={scene} />
      <Plane scene={scene} depth="back">
        <Layer scene={scene} id="glow" decor className={styles.glow} />
        {!photo && (
          <Layer scene={scene} id="crest" decor className={styles.ornamentLayer}>
            <Compass className={styles.ornament} />
          </Layer>
        )}
      </Plane>
      <Plane scene={scene} depth="mid">
        {photo && (
          <Layer scene={scene} id="portrait">
            {/* Sized for the frame's height: wide photos are cropped to it. */}
            <Photo
              image={photo}
              className={styles.hero}
              sizes="(min-aspect-ratio: 4/5) 38vw, 84vw"
              priority
            />
          </Layer>
        )}
        {photo && (
          <Layer scene={scene} id="stamp" decor className={styles.ornamentLayer}>
            <Postmark className={styles.ornament} />
          </Layer>
        )}
        <Layer scene={scene} id="eyebrow">
          <p className={styles.eyebrow}>
            <Message context={context} id="hero.eyebrow" />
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
        <Layer scene={scene} id="invite">
          <p className={styles.invite}>
            <Message context={context} id="template.hero.invite" />
          </p>
        </Layer>
        {hero && (hero.showDate || hero.showVenue) && (
          <Layer scene={scene} id="meta">
            <p className={styles.meta}>
              {hero.showDate && (
                <time className={styles.metaDate} dateTime={event.isoDate}>
                  {event.dateLong}
                </time>
              )}
              {hero.showVenue && <bdi className={styles.metaVenue}>{event.venue.name}</bdi>}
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
      <Plane scene={scene} depth="front" className={styles.passThrough}>
        {[1, 2, 3, 4].map((n) => (
          <Layer
            key={n}
            scene={scene}
            id={`corner-${String(n)}`}
            decor
            only="cinematic"
            className={cx(n % 2 === 0 && styles.cornerFlip)}
          >
            {n > 2 ? (
              <Cloud className={styles.ornament} />
            ) : (
              <PaperPlane className={styles.ornament} />
            )}
          </Layer>
        ))}
      </Plane>
      <Planes scene={scene} />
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
      <Ground scene={scene} />
      <Plane scene={scene} depth="back">
        {couple.intro && (
          <Layer scene={scene} id="halo" decor only="cinematic" className={styles.ornamentLayer}>
            <Flight className={styles.ornament} />
          </Layer>
        )}
      </Plane>
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <Heading>{couple.title}</Heading>
        </Layer>
        {couple.intro && (
          <Layer scene={scene} id="intro">
            <Paragraphs text={couple.intro} className={cx(styles.lead, styles.intro)} />
          </Layer>
        )}
        <Layer scene={scene} id="link" decor only="cinematic" className={styles.ornamentLayer}>
          <Divider className={styles.ornament} />
        </Layer>
        {partners.map(({ person, profile, letter }, index) => (
          <div key={person.fullName} className={styles.group}>
            <Layer scene={scene} id={`photo-${String(index + 1)}`}>
              <Photo
                image={profile.photo}
                className={styles.portrait}
                sizes="(min-aspect-ratio: 4/5) 22vw, 64vw"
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
      <Planes scene={scene} />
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
      <Ground scene={scene} />
      <Plane scene={scene} depth="back">
        <Layer scene={scene} id="path" decor only="cinematic" className={styles.ornamentLayer}>
          <Route className={cx(styles.ornament, styles.path)} />
        </Layer>
      </Plane>
      <Plane scene={scene} depth="screen">
        <Layer scene={scene} id="heading">
          <Heading>{story.title}</Heading>
        </Layer>
        {story.childhood && (
          <Layer scene={scene} id={`childhood${solo}`}>
            <Photo
              image={story.childhood}
              className={styles.window}
              sizes="(min-aspect-ratio: 4/5) 30vw, 72vw"
            />
          </Layer>
        )}
        {pages.map((page, index) => (
          <Layer
            key={`p${String(index)}`}
            scene={scene}
            id={`${story.childhood ? 'para-under' : 'para'}${solo}`}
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
                {milestone.photo ? (
                  <Layer scene={scene} id={`snap${solo}`} beat={index} of={milestones.length}>
                    <Photo
                      image={milestone.photo}
                      className={styles.window}
                      sizes="(min-aspect-ratio: 4/5) 28vw, 64vw"
                    />
                  </Layer>
                ) : (
                  <Layer
                    scene={scene}
                    id={`mark${solo}`}
                    beat={index}
                    of={milestones.length}
                    decor
                    className={styles.ornamentLayer}
                  >
                    <LuggageTag className={styles.ornament} />
                  </Layer>
                )}
                <Layer
                  scene={scene}
                  id={`${milestone.photo ? 'moment' : 'milestone'}${solo}`}
                  beat={index}
                  of={milestones.length}
                >
                  <bdi className={styles.year}>{milestone.label}</bdi>
                  <h3 className={styles.milestoneTitle} dir="auto">
                    {milestone.title}
                  </h3>
                  {milestone.text && <Paragraphs text={milestone.text} className={styles.muted} />}
                </Layer>
              </li>
            ))}
          </ol>
        )}
      </Plane>
      <Planes scene={scene} />
    </Scene>
  );
}

/* ---------------------------------------------------------------- countdown */

function CountdownScene({ context, sections, scene }: WorldSceneProps) {
  const countdown = sections.countdown;
  if (!countdown) return null;
  return (
    <Scene scene={scene} className={styles.scene}>
      <Ground scene={scene} />
      <Plane scene={scene} depth="back">
        <Layer scene={scene} id="dial" decor className={styles.ornamentLayer}>
          <Compass className={styles.ornament} />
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
          <p className={styles.dateLine}>
            <time dateTime={context.event.isoDate}>{context.event.dateLong}</time>
          </p>
        </Layer>
      </Plane>
      <Planes scene={scene} />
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
      <Ground scene={scene} />
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <Heading>{details?.title ?? location?.title ?? ''}</Heading>
        </Layer>
        {details && (
          <Layer scene={scene} id="when">
            <div className={styles.card}>
              <dl className={styles.facts}>
                <div>
                  <dt>
                    <Message context={context} id="details.date" />
                  </dt>
                  <dd className={styles.factBig}>
                    <time dateTime={event.isoDate}>{event.dateLong}</time>
                  </dd>
                </div>
                <div>
                  <dt>
                    <Message context={context} id="details.time" />
                  </dt>
                  <dd>{details.timeLabel}</dd>
                </div>
                {details.dressCode && (
                  <div>
                    <dt>
                      <Message context={context} id="details.dressCode" />
                    </dt>
                    <dd dir="auto">{details.dressCode}</dd>
                  </div>
                )}
              </dl>
              {details.notes && <Paragraphs text={details.notes} className={styles.muted} />}
              {details.calendarUrl && (
                <a className={styles.pill} href={details.calendarUrl} download>
                  <Message context={context} id="details.addToCalendar" />
                </a>
              )}
            </div>
          </Layer>
        )}
        <Layer scene={scene} id="where">
          <div className={styles.card}>
            {location && details && <h3 className={styles.cardTitle}>{location.title}</h3>}
            <p className={styles.factBig}>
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
                className={styles.pill}
                href={location.mapUrl}
                {...externalLinkProps(location.mapUrl)}
              >
                <Message context={context} id="location.openMap" />
              </a>
            )}
          </div>
        </Layer>
      </Plane>
      <Planes scene={scene} />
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
      <Ground scene={scene} />
      <Plane scene={scene} depth="back">
        <Layer scene={scene} id="stem" decor only="cinematic" className={styles.stemLine} />
      </Plane>
      <Plane scene={scene} depth="mid">
        <Layer scene={scene} id="heading">
          <Heading>{schedule.title}</Heading>
        </Layer>
        {pages.map((items, index) => (
          <Layer key={index} scene={scene} id="items" beat={index}>
            <ol className={styles.schedule} start={index * SCHEDULE_PAGE + 1}>
              {items.map((item) => (
                <li key={`${item.time}-${item.title}`} className={styles.scheduleItem}>
                  <time className={styles.scheduleTime} dateTime={item.time}>
                    {item.timeLabel}
                  </time>
                  <span className={styles.scheduleTitle} dir="auto">
                    {item.title}
                  </span>
                  {item.description && (
                    <span className={styles.muted} dir="auto">
                      {item.description}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </Layer>
        ))}
      </Plane>
      <Planes scene={scene} />
    </Scene>
  );
}

/* ------------------------------------------------------------------ gallery */

function Gallery({ sections, scene }: WorldSceneProps) {
  const gallery = sections.gallery;
  if (!gallery) return null;
  const { images } = gallery;
  const counts = { a: Math.ceil(images.length / 2), b: Math.floor(images.length / 2) };
  return (
    <Scene scene={scene} className={styles.scene}>
      <Ground scene={scene} />
      <Plane scene={scene} depth="screen">
        <Layer scene={scene} id="heading">
          <Heading>{gallery.title}</Heading>
        </Layer>
      </Plane>
      <Plane scene={scene} depth="mid">
        <ul className={styles.list}>
          {images.map((image, index) => {
            const side = index % 2 === 0 ? 'a' : 'b';
            return (
              <li key={image.src} className={styles.group}>
                <Layer
                  scene={scene}
                  id={`window-${side}`}
                  beat={Math.floor(index / 2)}
                  of={counts[side]}
                >
                  <Photo
                    image={image}
                    className={cx(styles.window, side === 'b' && styles.windowAlt)}
                    sizes="(min-aspect-ratio: 4/5) 32vw, 70vw"
                  />
                </Layer>
              </li>
            );
          })}
        </ul>
      </Plane>
      <Planes scene={scene} />
    </Scene>
  );
}

/* --------------------------------------------------------------- invitation */

/** Two linked rings on a luggage tag, which closes the invitation; served from apps/web/public. */
const EMBLEM_SRC = '/templates/voyage/emblem.webp';

function Invitation({ context, sections, scene }: WorldSceneProps) {
  const { rsvp, closing } = sections;
  return (
    <Scene scene={scene} className={styles.scene}>
      <Ground scene={scene} />
      <Plane scene={scene} depth="back">
        <Layer scene={scene} id="aura" decor className={styles.ornamentLayer}>
          <Flight className={cx(styles.ornament, styles.garland)} />
        </Layer>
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
            <RsvpAction
              context={context}
              rsvp={rsvp}
              className={styles.button}
              giftClassName={styles.pill}
            />
          </Layer>
        )}
        {!rsvp && context.giftsUrl && (
          <Layer scene={scene} id="reply" className={styles.reply}>
            <GiftIdeas context={context} className={styles.button} main />
          </Layer>
        )}
        {closing && (
          <Layer scene={scene} id="closing">
            <footer className={styles.closing}>
              <img
                className={styles.emblem}
                src={EMBLEM_SRC}
                alt=""
                width={320}
                height={190}
                loading="lazy"
                decoding="async"
              />
              {closing.message && <Paragraphs text={closing.message} className={styles.lead} />}
              <p className={styles.farewell}>
                <Message context={context} id="template.closing.farewell" />
              </p>
              <p className={styles.signature} dir="auto">
                {closing.signature ?? <CoupleNames context={context} />}
              </p>
            </footer>
          </Layer>
        )}
      </Plane>
      <Planes scene={scene} />
    </Scene>
  );
}

/* ------------------------------------------------------------- registration */

export const voyageScenes: readonly WorldScene[] = [
  { id: 'opening', covers: ['hero'], when: (s) => !s.hero?.image, Component: Opening },
  {
    id: 'opening-photo',
    covers: ['hero'],
    when: (s) => Boolean(s.hero?.image),
    Component: Opening,
  },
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
