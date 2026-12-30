'use client';

import type { ReactNode } from 'react';
import { GIFT_NOTE_MAX, type GiftInterest, RSVP_MAX_GUESTS } from '@everlune/invitation-core';
import { todayIn } from '@/lib/editor/dates';
import { COMMON_TIME_ZONES, currentPortrait } from '@/lib/editor/draft';
import { GIFT_LABELS, HOME_INTERESTS, PERSON_INTERESTS } from '@/lib/gifts';
import {
  type Mood,
  previewOf,
  type TemplateId,
  templateInfo,
  TEMPLATES,
} from '@/lib/showcase-templates';
import { NAME_EDIT_DAYS } from '@/lib/editor/edit-rules';
import { coupleNames, displayNameOf, familyLineOf } from '@/lib/editor/to-invitation';
import { PlusIcon } from '../icons';
import { Card, SelectField, StepperField, TextArea, TextField, Toggle } from './fields';
import { GalleryField } from './GalleryField';
import { PhotoField } from './PhotoField';
import { photoUrl } from './photos';
import { fieldId, getIn, useEditor } from './state';
import { PortraitStatus } from './PortraitStatus';
import { ContactLinks } from '../ContactLinks';
import styles from './Editor.module.css';

const newId = () => Math.random().toString(36).slice(2, 10);

/** Move up / move down / remove for an item in a list. */
function ItemTools({
  label,
  index,
  count,
  onMove,
  onRemove,
}: {
  label: string;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
}) {
  return (
    <div className={styles['itemTools']}>
      <button
        type="button"
        className={styles['iconButton']}
        aria-label={`Move ${label} up`}
        disabled={index === 0}
        onClick={() => {
          onMove(index, index - 1);
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
          <path
            d="m4 10 4-4 4 4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <button
        type="button"
        className={styles['iconButton']}
        aria-label={`Move ${label} down`}
        disabled={index === count - 1}
        onClick={() => {
          onMove(index, index + 1);
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
          <path
            d="m4 6 4 4 4-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <button
        type="button"
        className={styles['iconButton']}
        aria-label={`Remove ${label}`}
        onClick={onRemove}
      >
        <svg aria-hidden="true" viewBox="0 0 16 16" width="14" height="14">
          <path
            d="m4.5 4.5 7 7m0-7-7 7"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}

function AddButton({
  children,
  onClick,
  disabled,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" className={styles['addButton']} onClick={onClick} disabled={disabled}>
      <PlusIcon /> {children}
    </button>
  );
}

/** Radio cards bound to a draft field. */
function Choices({
  field,
  legend,
  options,
  columns = 2,
}: {
  field: string;
  legend: string;
  options: readonly { value: string; label: string; description?: string; media?: ReactNode }[];
  columns?: number;
}) {
  const { draft, update } = useEditor();
  const value = getIn(draft, field);
  return (
    <fieldset className={styles['choices']} style={{ '--columns': columns } as React.CSSProperties}>
      {/* Each card's title already says it on screen. */}
      <legend className={styles['visuallyHidden']}>{legend}</legend>
      <div className={styles['choiceGrid']}>
        {options.map((option) => (
          <label
            key={option.value}
            className={styles['choice']}
            data-checked={value === option.value ? '' : undefined}
          >
            <input
              type="radio"
              name={fieldId(field)}
              value={option.value}
              checked={value === option.value}
              onChange={() => {
                update(field, option.value);
              }}
            />
            {option.media}
            <span className={styles['choiceText']}>
              <span className={styles['choiceLabel']}>{option.label}</span>
              {option.description && (
                <span className={styles['choiceDescription']}>{option.description}</span>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// ----------------------------------------------------------------------------- couple

function PersonCard({ who }: { who: 'bride' | 'groom' }) {
  const { draft, nameRules } = useEditor();
  const locked = nameRules?.locked ?? false;
  const person = draft[who];
  const title = who === 'bride' ? 'The bride' : 'The groom';
  const example = who === 'bride' ? 'Layla Ahmed Haddad' : 'Omar Khalil';
  const first = displayNameOf(person);
  const family = familyLineOf(who, person);
  return (
    <Card title={title}>
      <TextField
        field={`${who}.fullName`}
        label="Full name"
        hint={
          locked
            ? 'Locked: the time to correct names has passed.'
            : 'First name first, then the rest of the name, as it should appear on the invitation.'
        }
        readOnly={locked}
        placeholder={`e.g. ${example}`}
        max={120}
        autoComplete="off"
      />
      {/* What we make of it: the large script name and the family line. */}
      <div className={styles['namePreview']} aria-live="polite">
        <span className={styles['namePreviewLabel']}>On your invitation</span>
        {first ? (
          <>
            <span className={styles['namePreviewScript']}>{first}</span>
            {family && <span className={styles['namePreviewFamily']}>{family}</span>}
          </>
        ) : (
          <span className={styles['namePreviewEmpty']}>Your name appears here as you type.</span>
        )}
      </div>
    </Card>
  );
}

export function CoupleStep() {
  const { nameRules } = useEditor();
  return (
    <>
      {nameRules?.locked ? (
        <p className={styles['note']}>
          Names lock {NAME_EDIT_DAYS} days after publishing. Is one of them wrong? Write to us by{' '}
          <ContactLinks />.
        </p>
      ) : (
        nameRules?.until && (
          <p className={styles['note']}>
            You can still correct your names until {nameRules.until}. Update your invitation before
            then, or guests keep seeing the old ones.
          </p>
        )
      )}
      <div className={styles['pair']}>
        <PersonCard who="bride" />
        <PersonCard who="groom" />
      </div>
    </>
  );
}

// -------------------------------------------------------------------------------- day

export function DayStep() {
  const { draft } = useEditor();
  const zones = COMMON_TIME_ZONES.some((zone) => zone.id === draft.event.timeZone)
    ? COMMON_TIME_ZONES
    : [
        ...COMMON_TIME_ZONES,
        { id: draft.event.timeZone, label: draft.event.timeZone.replace(/_/g, ' ') },
      ];
  return (
    <>
      <Card title="When">
        <div className={styles['row']}>
          <TextField
            field="event.date"
            label="Date"
            type="date"
            min={todayIn(draft.event.timeZone)}
          />
          <TextField field="event.startTime" label="Guests arrive" type="time" />
          <TextField field="event.endTime" label="Ends" type="time" optional />
        </div>
        <SelectField
          field="event.timeZone"
          label="Venue time zone"
          hint="The countdown and calendar invite follow the venue’s time, wherever guests are."
          options={zones.map((zone) => ({ value: zone.id, label: zone.label }))}
        />
      </Card>
      <Card title="Where">
        <TextField
          field="event.venueName"
          label="Venue"
          placeholder="e.g. The Pearl Garden"
          max={120}
        />
        <TextArea
          field="event.address"
          label="Address"
          placeholder={'Street and area\nCity, country'}
          hint="Guests can open it in their maps app."
          max={300}
          rows={2}
        />
        <TextField
          field="event.mapUrl"
          label="Map link"
          optional
          type="url"
          inputMode="url"
          placeholder="https://maps.app.goo.gl/…"
          hint="Paste a Google Maps or Apple Maps link to pin the exact spot."
        />
      </Card>
    </>
  );
}

// ----------------------------------------------------------------------------- photos

export function PhotosStep() {
  const { draft } = useEditor();
  const bride = displayNameOf(draft.bride) || 'The bride';
  const groom = displayNameOf(draft.groom) || 'The groom';
  return (
    <>
      <Card
        title="Opening photo"
        description="The first thing guests see, framed in the design you choose."
      >
        <PhotoField
          field="hero.photo"
          label="Photo of you two"
          hint="Portrait (upright) photos fit the arch best."
          maxSide={2400}
          aspect={4 / 5}
        />
        <TextField
          field="hero.tagline"
          label="Tagline"
          optional
          placeholder="e.g. Two hearts, one story"
          max={160}
        />
      </Card>
      <Card title="Portraits" description="A photo and a few words about each of you.">
        <TextArea
          field="couple.intro"
          label="Introduction"
          optional
          placeholder="Together with their families, we joyfully invite you to celebrate our marriage."
          max={600}
          rows={2}
        />
        {/* One grid: both photos share a row, so the two "About" fields line up below them. */}
        <div className={styles['portraitsFrame']}>
          <div className={styles['portraits']}>
            <PhotoField
              field="couple.bridePhoto"
              label={`${bride}’s portrait`}
              maxSide={1600}
              aspect={3 / 4}
              matchFrame
            />
            <TextArea
              field="couple.brideBio"
              label={`About ${displayNameOf(draft.bride) || 'the bride'}`}
              optional
              placeholder="Architect, early riser…"
              max={400}
              rows={2}
            />
            <PhotoField
              field="couple.groomPhoto"
              label={`${groom}’s portrait`}
              maxSide={1600}
              aspect={3 / 4}
              matchFrame
            />
            <TextArea
              field="couple.groomBio"
              label={`About ${displayNameOf(draft.groom) || 'the groom'}`}
              optional
              placeholder="Musician, terrible cook…"
              max={400}
              rows={2}
            />
          </div>
        </div>
      </Card>
    </>
  );
}

// ------------------------------------------------------------------------------ story

export function StoryStep() {
  const { draft, replace } = useEditor();
  const bride = displayNameOf(draft.bride) || 'The bride';
  const groom = displayNameOf(draft.groom) || 'The groom';
  const { paragraphs, milestones } = draft.story;
  const portrait = currentPortrait(draft);
  const moveIn = (list: unknown[], from: number, to: number) => {
    const [item] = list.splice(from, 1);
    if (item !== undefined) list.splice(to, 0, item);
  };
  return (
    <>
      <Card
        title="The two of you as children"
        description="We turn a childhood photo of each of you into one photo of you side by side, as if you had grown up together. It opens your story."
        aside={<span className={styles['badge']}>AI portrait</span>}
      >
        <div className={styles['pair']}>
          <PhotoField
            field="childhood.bride"
            label={`${bride} as a child`}
            maxSide={504 /* FLUX.2 on Workers AI takes references under 512×512 (lib/ai) */}
            aspect={3 / 4}
            matchFrame
            isPrivate
            focus={false}
          />
          <PhotoField
            field="childhood.groom"
            label={`${groom} as a child`}
            maxSide={504 /* FLUX.2 on Workers AI takes references under 512×512 (lib/ai) */}
            aspect={3 / 4}
            matchFrame
            isPrivate
            focus={false}
          />
        </div>
        <p className={styles['note']}>
          Clear, front-facing photos work best: one child per photo, face visible. They stay private
          and are used only to create your portrait, which we paint when you publish. It opens your
          story, so write at least one paragraph below.
        </p>
        <PortraitStatus />
        {portrait && (
          <figure className={styles['portraitResult']}>
            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded media, sized by the record */}
            <img
              src={photoUrl(portrait)}
              width={portrait.width}
              height={portrait.height}
              alt="Your portrait: the two of you as children"
            />
            <figcaption>
              Your portrait opens your story. Change a photo and we paint a new one when you
              publish.
            </figcaption>
          </figure>
        )}
        {(draft.childhood.bride ?? draft.childhood.groom) && (
          <Toggle
            field="childhood.consent"
            label="I have permission to use these photos"
            hint="Both of you agree to these photos being used to create the portrait."
          />
        )}
      </Card>

      <Card
        title="How it began"
        description="A few short paragraphs. Each one gets its own moment on screen."
      >
        <TextField field="story.title" label="Heading" optional placeholder="Our story" max={80} />
        {paragraphs.map((_, index) => (
          <div key={`p${String(index)}`} className={styles['listItem']}>
            <TextArea
              field={`story.paragraphs.${index}`}
              label={paragraphs.length > 1 ? `Paragraph ${index + 1}` : 'Your story'}
              placeholder={
                index === 0
                  ? 'Long before we met, we were two children growing up a few streets apart…'
                  : 'It took twenty years and one rainy bookshop for our paths to cross…'
              }
              max={1200}
              rows={3}
            />
            {paragraphs.length > 1 && (
              <ItemTools
                label={`paragraph ${index + 1}`}
                index={index}
                count={paragraphs.length}
                onMove={(from, to) => {
                  replace((next) => {
                    moveIn(next.story.paragraphs, from, to);
                  });
                }}
                onRemove={() => {
                  replace((next) => void next.story.paragraphs.splice(index, 1));
                }}
              />
            )}
          </div>
        ))}
        <AddButton
          disabled={paragraphs.length >= 8}
          onClick={() => {
            replace((next) => void next.story.paragraphs.push(''));
          }}
        >
          Add a paragraph
        </AddButton>
      </Card>

      <Card title="Moments" description="Milestones along the way, each with an optional photo.">
        {milestones.map((milestone, index) => (
          <div key={milestone.id} className={styles['listItem']}>
            <div className={styles['listItemHeader']}>
              <span className={styles['listItemTitle']}>
                {milestone.title.trim() || `Moment ${index + 1}`}
              </span>
              <ItemTools
                label={`moment ${index + 1}`}
                index={index}
                count={milestones.length}
                onMove={(from, to) => {
                  replace((next) => {
                    moveIn(next.story.milestones, from, to);
                  });
                }}
                onRemove={() => {
                  replace((next) => void next.story.milestones.splice(index, 1));
                }}
              />
            </div>
            <div className={styles['rowWide']}>
              <TextField
                field={`story.milestones.${index}.label`}
                label="Year or label"
                placeholder="2019"
                max={40}
              />
              <TextField
                field={`story.milestones.${index}.title`}
                label="Title"
                placeholder="First meeting"
                max={80}
              />
            </div>
            <TextArea
              field={`story.milestones.${index}.text`}
              label="A line about it"
              optional
              placeholder="A shared love of the same book."
              max={400}
              rows={2}
            />
            <PhotoField
              field={`story.milestones.${index}.photo`}
              label="Photo"
              maxSide={1400}
              aspect={4 / 5}
            />
          </div>
        ))}
        <AddButton
          disabled={milestones.length >= 12}
          onClick={() => {
            replace(
              (next) =>
                void next.story.milestones.push({ id: newId(), label: '', title: '', text: '' }),
            );
          }}
        >
          Add a moment
        </AddButton>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------- details

export function DetailsStep() {
  const { draft, replace } = useEditor();
  const items = draft.schedule;
  return (
    <>
      <Card title="Dress code & notes">
        <TextField
          field="details.dressCode"
          label="Dress code"
          optional
          placeholder="e.g. Black tie"
          max={120}
        />
        <TextArea
          field="details.notes"
          label="Notes for guests"
          optional
          placeholder={'Adults only, please.\nValet parking is available at the main entrance.'}
          max={600}
          rows={3}
        />
      </Card>
      <Card
        title="Programme"
        description="The shape of the evening, from arrival to the last dance."
      >
        {items.map((item, index) => (
          <div key={item.id} className={styles['listItem']}>
            <div className={styles['listItemHeader']}>
              <span className={styles['listItemTitle']}>
                {item.title.trim() || `Part ${index + 1}`}
              </span>
              <ItemTools
                label={`part ${index + 1}`}
                index={index}
                count={items.length}
                onMove={(from, to) => {
                  replace((next) => {
                    const [moved] = next.schedule.splice(from, 1);
                    if (moved) next.schedule.splice(to, 0, moved);
                  });
                }}
                onRemove={() => {
                  replace((next) => void next.schedule.splice(index, 1));
                }}
              />
            </div>
            <div className={styles['rowWide']}>
              <TextField field={`schedule.${index}.time`} label="Time" type="time" />
              <TextField
                field={`schedule.${index}.title`}
                label="What happens"
                placeholder="Ceremony"
                max={80}
              />
            </div>
            <TextField
              field={`schedule.${index}.description`}
              label="Detail"
              optional
              placeholder="Welcome drinks in the garden"
              max={240}
            />
          </div>
        ))}
        <AddButton
          disabled={items.length >= 20}
          onClick={() => {
            replace((next) => {
              const last = next.schedule.at(-1)?.time;
              next.schedule.push({
                id: newId(),
                time: last ?? next.event.startTime,
                title: '',
                description: '',
              });
            });
          }}
        >
          Add to the programme
        </AddButton>
      </Card>
      <Card title="Directions">
        <TextArea
          field="location.directions"
          label="Finding the venue"
          optional
          placeholder="Enter through the garden gate. Parking is on the left."
          max={600}
          rows={2}
        />
      </Card>
      <Card title="Gallery">
        <GalleryField />
      </Card>
    </>
  );
}

// ------------------------------------------------------------------------------- rsvp

export function RsvpStep() {
  const { draft } = useEditor();
  const names = coupleNames(draft);
  return (
    <>
      <Card
        title="Replies"
        description="Guests reply in the invitation: whether they are coming, their name and how many people. Every reply lands in your guest list."
      >
        <Toggle
          field="rsvp.method"
          values={['form', 'none']}
          label="Ask guests to reply"
          hint="Turn off to leave the RSVP out of your invitation."
        />
        {draft.rsvp.method === 'form' && (
          <>
            <StepperField
              field="rsvp.maxGuests"
              label="People per reply"
              hint="The most one guest can reply for, themselves included."
              unit="people"
              min={1}
              max={RSVP_MAX_GUESTS}
            />
            <TextArea
              field="rsvp.message"
              label="Invitation to reply"
              optional
              placeholder="We would be honoured by your presence."
              max={400}
              rows={2}
            />
            <TextField
              field="rsvp.deadline"
              label="Reply by"
              type="date"
              optional
              min={todayIn(draft.event.timeZone)}
            />
          </>
        )}
      </Card>
      <Card title="Countdown">
        <Toggle
          field="countdown"
          label="Show a countdown to the day"
          hint="Days, hours and minutes until you celebrate."
        />
      </Card>
      <Card title="Farewell" description="The last words guests read.">
        <TextArea
          field="closing.message"
          label="Closing message"
          optional
          placeholder="We cannot wait to celebrate with you."
          max={600}
          rows={2}
        />
        <TextField
          field="closing.signature"
          label="Signature"
          optional
          placeholder={names ? `With love, ${names}` : 'With love, Layla & Omar'}
          max={120}
        />
        <Toggle
          field="credit"
          label="Show “Made with Everlune”"
          hint="A small line under your RSVP, with a discount for guests who want their own."
        />
      </Card>
    </>
  );
}

// ------------------------------------------------------------------------------ gifts

/** What one of them (or their home) would love: chips to tap and a note in their own words. */
function GiftWishCard({
  who,
  title,
  interests,
  placeholder,
}: {
  who: 'bride' | 'groom' | 'home';
  title: string;
  interests: readonly GiftInterest[];
  placeholder: string;
}) {
  const { draft, update } = useEditor();
  const chosen = draft.gifts[who].interests;
  return (
    <Card title={title}>
      <fieldset className={styles['chips']}>
        <legend className={styles['label']}>Choose what fits best</legend>
        <div className={styles['chipList']}>
          {interests.map((interest) => (
            <label key={interest} className={styles['chip']}>
              <input
                type="checkbox"
                checked={chosen.includes(interest)}
                onChange={(event) => {
                  update(
                    `gifts.${who}.interests`,
                    event.target.checked
                      ? [...chosen, interest]
                      : chosen.filter((other) => other !== interest),
                  );
                }}
              />
              {GIFT_LABELS[interest]}
            </label>
          ))}
        </div>
      </fieldset>
      <TextArea
        field={`gifts.${who}.note`}
        label="Anything else"
        hint="What you already have, sizes, colours or brands."
        optional
        placeholder={placeholder}
        max={GIFT_NOTE_MAX}
        rows={2}
      />
    </Card>
  );
}

export function GiftsStep() {
  const { draft } = useEditor();
  return (
    <>
      <Card
        title="Help guests choose"
        description="Your invitation gets a “Gift ideas” button. A guest says who the gift is for, and AI suggests a short list from what you choose here."
        aside={<span className={styles['badge']}>AI ideas</span>}
      >
        <Toggle
          field="gifts.enabled"
          label="Offer gift ideas"
          hint="Guests see the ideas, not your answers. An idea can still hint at what you wrote."
        />
      </Card>
      {draft.gifts.enabled && (
        <>
          <GiftWishCard
            who="bride"
            title={`For ${displayNameOf(draft.bride) || 'the bride'}`}
            interests={PERSON_INTERESTS}
            placeholder="Loves gold jewellery, not silver."
          />
          <GiftWishCard
            who="groom"
            title={`For ${displayNameOf(draft.groom) || 'the groom'}`}
            interests={PERSON_INTERESTS}
            placeholder="Already has an espresso machine."
          />
          <GiftWishCard
            who="home"
            title="For your home"
            interests={HOME_INTERESTS}
            placeholder="A small flat in warm, neutral colours."
          />
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------------------------- look

const preview = (template: TemplateId, mood: Mood) => {
  const src = previewOf(template, mood);
  // Keyed by its picture: a reused <img> would go on showing the last design until the new one
  // has loaded.
  // eslint-disable-next-line @next/next/no-img-element -- small static preview
  return <img key={src} className={styles['moodImage']} src={src} alt="" loading="lazy" />;
};

export function LookStep() {
  const { draft } = useEditor();
  const template = templateInfo(draft.template);
  return (
    <>
      <Card title="Design" description="Each one has its own opening, movement and music.">
        <Choices
          field="template"
          legend="Design"
          columns={3}
          options={TEMPLATES.map(({ id, name, description }) => ({
            value: id,
            label: name,
            description,
            media: preview(id, draft.mood),
          }))}
        />
      </Card>
      <Card title={`${template.name}, light or dark`}>
        <Choices
          field="mood"
          legend="Mood"
          options={[
            {
              value: 'light',
              label: 'Light',
              description: template.light,
              media: preview(template.id, 'light'),
            },
            {
              value: 'dark',
              label: 'Dark',
              description: template.dark,
              media: preview(template.id, 'dark'),
            },
          ]}
        />
        <p className={styles['note']}>You can still change both after you share your invitation.</p>
      </Card>
    </>
  );
}
