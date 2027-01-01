'use client';

import type { ReactNode } from 'react';
import { GIFT_NOTE_MAX, type GiftInterest, RSVP_MAX_GUESTS } from '@everlune/invitation-core';
import { todayIn } from '@/lib/editor/dates';
import { COMMON_TIME_ZONES, currentPortrait } from '@/lib/editor/draft';
import { useSay } from '@/components/language/LanguageProvider';
import {
  type Both,
  directionOf,
  inBoth,
  type Language,
  type Words,
  LANGUAGE_NAMES,
  LANGUAGES,
} from '@/lib/language';
import { GIFT_LABELS, HOME_INTERESTS, PERSON_INTERESTS } from '@/lib/gifts';
import {
  type Mood,
  MOOD_LABELS,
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

/** Examples are in the invitation's language, like the words they stand in for. */
const useSample = () => {
  const { language } = useEditor().draft;
  return <T,>(both: Both<T>): T => both[language];
};

/** What to call each of them: by name once we know it. */
const useNames = () => {
  const { draft } = useEditor();
  const named = (who: 'bride' | 'groom') => displayNameOf(draft[who]);
  return { bride: named('bride'), groom: named('groom') };
};

const newId = () => Math.random().toString(36).slice(2, 10);

/** Move up / move down / remove for an item in a list. */
function ItemTools({
  label,
  index,
  count,
  onMove,
  onRemove,
}: {
  label: Words;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: () => void;
}) {
  const say = useSay();
  return (
    <div className={styles['itemTools']}>
      <button
        type="button"
        className={styles['iconButton']}
        aria-label={say({ en: `Move ${label.en} up`, ar: `انقل ${label.ar} لأعلى` })}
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
        aria-label={say({ en: `Move ${label.en} down`, ar: `انقل ${label.ar} لأسفل` })}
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
        aria-label={say({ en: `Remove ${label.en}`, ar: `احذف ${label.ar}` })}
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
  options: readonly {
    value: string;
    label: string;
    description?: string;
    media?: ReactNode;
    /** When the option speaks another language than the page. */
    language?: Language;
  }[];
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
            lang={option.language}
            dir={option.language && directionOf(option.language)}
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

const PEOPLE = {
  bride: { en: 'The bride', ar: 'العروس' },
  groom: { en: 'The groom', ar: 'العريس' },
} as const;

const EXAMPLES = {
  bride: { en: 'e.g. Layla Ahmed Haddad', ar: 'مثلًا: ليلى أحمد حداد' },
  groom: { en: 'e.g. Omar Khalil', ar: 'مثلًا: عمر خليل' },
} as const;

/** A taste of each language on its card, always in that language. */
const INVITED = {
  en: { line: 'You’re invited', date: '12 June 2027', reading: 'Written left to right' },
  ar: {
    line: 'يسعدنا حضوركم زفافنا',
    date: '١٢ يونيو ٢٠٢٧',
    reading: 'الكتابة من اليمين إلى اليسار',
  },
} as const;

function PersonCard({ who }: { who: 'bride' | 'groom' }) {
  const say = useSay();
  const sample = useSample();
  const { draft, nameRules } = useEditor();
  const locked = nameRules?.locked ?? false;
  const person = draft[who];
  const title = say(PEOPLE[who]);
  const example = sample(EXAMPLES[who]);
  const first = displayNameOf(person);
  const family = familyLineOf(who, person, draft.language);
  return (
    <Card title={title}>
      <TextField
        field={`${who}.fullName`}
        label={say({ en: 'Full name', ar: 'الاسم الكامل' })}
        hint={
          locked
            ? say({
                en: 'Locked: the time to correct names has passed.',
                ar: 'انتهت مهلة تصحيح الاسمين.',
              })
            : say({
                en: 'Enter the full name exactly as you’d like guests to see it, starting with the first name.',
                ar: 'ابدأ بالاسم الأول، ثم اكتب بقية الاسم كما تودّ أن يظهر في الدعوة.',
              })
        }
        readOnly={locked}
        placeholder={example}
        max={120}
        autoComplete="off"
      />
      {/* What we make of it: the large script name and the family line. */}
      <div className={styles['namePreview']} aria-live="polite" data-language={draft.language}>
        <span className={styles['namePreviewLabel']}>
          {say({ en: 'On your invitation', ar: 'في دعوتك' })}
        </span>
        {first ? (
          <>
            <span className={styles['namePreviewScript']} dir="auto">
              {first}
            </span>
            {family && (
              <span
                className={styles['namePreviewFamily']}
                lang={draft.language}
                dir={directionOf(draft.language)}
              >
                {family}
              </span>
            )}
          </>
        ) : (
          <span className={styles['namePreviewEmpty']}>
            {say({ en: 'Your name appears here as you type.', ar: 'سترى الاسم هنا أثناء كتابته.' })}
          </span>
        )}
      </div>
    </Card>
  );
}

/** Which language guests read: the first choice, since every other answer is written in it. */
function LanguageCard() {
  const say = useSay();
  return (
    <Card
      title={say({ en: 'Invitation language', ar: 'لغة الدعوة' })}
      description={say({
        en: 'Choose the language your guests will read. Enter your names and story in that language too. They’ll appear exactly as you write them.',
        ar: 'اختر لغة الدعوة، واكتب الاسمين والحكاية باللغة نفسها. ستظهر لضيوفك كما كتبتها.',
      })}
    >
      <Choices
        field="language"
        legend={say({ en: 'Invitation language', ar: 'لغة الدعوة' })}
        options={LANGUAGES.map((language) => ({
          value: language,
          language,
          label: LANGUAGE_NAMES[language],
          description: INVITED[language].reading,
          media: (
            <span className={styles['languageSample']} data-language={language} aria-hidden="true">
              <span>{INVITED[language].line}</span>
              <span>{INVITED[language].date}</span>
            </span>
          ),
        }))}
      />
    </Card>
  );
}

export function CoupleStep() {
  const say = useSay();
  const { nameRules } = useEditor();
  return (
    <>
      <LanguageCard />
      {nameRules?.locked ? (
        <p className={styles['note']}>
          {say({
            en: `Names lock ${String(NAME_EDIT_DAYS)} days after publishing. Is one of them wrong? Write to us by`,
            ar: `تنتهي مهلة تصحيح الاسمين بعد ${String(NAME_EDIT_DAYS)} أيام من النشر. إذا احتجت إلى تصحيح اسم بعد ذلك، فتواصل معنا على`,
          })}{' '}
          <ContactLinks />.
        </p>
      ) : (
        nameRules?.until && (
          <p className={styles['note']}>
            {say({
              en: `You can still correct your names until ${nameRules.until.en}. Update your invitation before then, or guests keep seeing the old ones.`,
              ar: `يمكنك تصحيح الاسمين حتى ${nameRules.until.ar}. انشر التعديل قبل هذا الموعد ليظهر لضيوفك.`,
            })}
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
  const say = useSay();
  const sample = useSample();
  const { draft } = useEditor();
  const zones = COMMON_TIME_ZONES.some((zone) => zone.id === draft.event.timeZone)
    ? COMMON_TIME_ZONES
    : [
        ...COMMON_TIME_ZONES,
        { id: draft.event.timeZone, label: inBoth(() => draft.event.timeZone.replace(/_/g, ' ')) },
      ];
  return (
    <>
      <Card title={say({ en: 'When', ar: 'الموعد' })}>
        <div className={styles['row']}>
          <TextField
            field="event.date"
            label={say({ en: 'Date', ar: 'التاريخ' })}
            type="date"
            min={todayIn(draft.event.timeZone)}
          />
          <TextField
            field="event.startTime"
            label={say({ en: 'Guests arrive', ar: 'وصول الضيوف' })}
            type="time"
          />
          <TextField
            field="event.endTime"
            label={say({ en: 'Ends', ar: 'النهاية' })}
            type="time"
            optional
          />
        </div>
        <SelectField
          field="event.timeZone"
          label={say({ en: 'Venue time zone', ar: 'المنطقة الزمنية للمكان' })}
          hint={say({
            en: 'The countdown and calendar invite follow the venue’s time, wherever guests are.',
            ar: 'يعتمد العدّ التنازلي وموعد الزفاف في التقويم على التوقيت المحلي لمكان الحفل، حتى لو كان الضيوف في بلد آخر.',
          })}
          options={zones.map((zone) => ({ value: zone.id, label: say(zone.label) }))}
        />
      </Card>
      <Card title={say({ en: 'Where', ar: 'المكان' })}>
        <TextField
          field="event.venueName"
          label={say({ en: 'Venue', ar: 'المكان' })}
          placeholder={sample({ en: 'e.g. The Pearl Garden', ar: 'مثلًا: حديقة اللؤلؤة' })}
          max={120}
        />
        <TextArea
          field="event.address"
          label={say({ en: 'Address', ar: 'العنوان' })}
          placeholder={sample({
            en: 'Street and area\nCity, country',
            ar: 'الشارع والحي\nالمدينة، الدولة',
          })}
          hint={say({
            en: 'Guests can open it in their maps app.',
            ar: 'يمكن لضيوفك فتحه في تطبيق الخرائط.',
          })}
          max={300}
          rows={2}
        />
        <TextField
          field="event.mapUrl"
          label={say({ en: 'Map link', ar: 'رابط الخريطة' })}
          optional
          type="url"
          inputMode="url"
          placeholder={sample({ en: 'https://maps.app.goo.gl/…', ar: 'https://maps.app.goo.gl/…' })}
          hint={say({
            en: 'Paste a Google Maps or Apple Maps link to pin the exact spot.',
            ar: 'أضف رابطًا من خرائط Google أو Apple لتحديد الموقع بدقّة.',
          })}
        />
      </Card>
    </>
  );
}

// ----------------------------------------------------------------------------- photos

export function PhotosStep() {
  const say = useSay();
  const sample = useSample();
  const { bride, groom } = useNames();
  return (
    <>
      <Card
        title={say({ en: 'Opening photo', ar: 'صورة الافتتاح' })}
        description={say({
          en: 'The first thing guests see, framed in the design you choose.',
          ar: 'أول صورة يراها ضيوفكما، داخل إطار من التصميم الذي اخترتماه.',
        })}
      >
        <PhotoField
          field="hero.photo"
          label={say({ en: 'Photo of you two', ar: 'صورة تجمعكما' })}
          hint={say({
            en: 'Portrait (upright) photos fit the arch best.',
            ar: 'تبدو الصورة العمودية أفضل داخل الإطار.',
          })}
          maxSide={2400}
          aspect={4 / 5}
        />
        <TextField
          field="hero.tagline"
          label={say({ en: 'Tagline', ar: 'عبارة قصيرة' })}
          optional
          placeholder={sample({
            en: 'e.g. It started in a bookshop',
            ar: 'مثلًا: بدأت حكايتنا في مكتبة',
          })}
          max={160}
        />
      </Card>
      <Card
        title={say({ en: 'Portraits', ar: 'صورة لكلّ منكما' })}
        description={say({
          en: 'A photo and a few words about each of you.',
          ar: 'صورة ونبذة قصيرة عن كلّ منكما.',
        })}
      >
        <TextArea
          field="couple.intro"
          label={say({ en: 'Introduction', ar: 'المقدمة' })}
          optional
          placeholder={sample({
            en: 'Our families are joining us for a day we’ve dreamed of sharing with you. Come celebrate our wedding with us.',
            ar: 'يسعدنا مع عائلتينا أن ندعوكم إلى زفافنا. بحضوركم تكتمل فرحتنا.',
          })}
          max={600}
          rows={2}
        />
        {/* One grid: both photos share a row, so the two "About" fields line up below them. */}
        <div className={styles['portraitsFrame']}>
          <div className={styles['portraits']}>
            <PhotoField
              field="couple.bridePhoto"
              label={say({
                en: `${bride || 'The bride'}’s portrait`,
                ar: `صورة ${bride || 'العروس'}`,
              })}
              maxSide={1600}
              aspect={3 / 4}
              matchFrame
            />
            <TextArea
              field="couple.brideBio"
              label={say({
                en: `About ${bride || 'the bride'}`,
                ar: `نبذة عن ${bride || 'العروس'}`,
              })}
              optional
              placeholder={sample({
                en: 'Architect, early riser…',
                ar: 'مهندسة معمارية تحبّ الصباح الباكر…',
              })}
              max={400}
              rows={2}
            />
            <PhotoField
              field="couple.groomPhoto"
              label={say({
                en: `${groom || 'The groom'}’s portrait`,
                ar: `صورة ${groom || 'العريس'}`,
              })}
              maxSide={1600}
              aspect={3 / 4}
              matchFrame
            />
            <TextArea
              field="couple.groomBio"
              label={say({ en: `About ${groom || 'the groom'}`, ar: `عن ${groom || 'العريس'}` })}
              optional
              placeholder={sample({
                en: 'Musician, terrible cook…',
                ar: 'موسيقي يكتشف متعة الطبخ…',
              })}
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
  const say = useSay();
  const sample = useSample();
  const { draft, replace } = useEditor();
  const { bride, groom } = useNames();
  const { paragraphs, milestones } = draft.story;
  const portrait = currentPortrait(draft);
  const moveIn = (list: unknown[], from: number, to: number) => {
    const [item] = list.splice(from, 1);
    if (item !== undefined) list.splice(to, 0, item);
  };
  return (
    <>
      <Card
        title={say({ en: 'The two of you as children', ar: 'صورتكما في الطفولة' })}
        description={say({
          en: 'Your story can open with a portrait of you as children, side by side. We create it from one childhood photo of each of you.',
          ar: 'يمكن أن تبدأ حكايتكما بصورة تتخيّل لقاءكما طفلين. نُعدّها من صورتين، واحدة من طفولة كلّ منكما.',
        })}
        aside={
          <span className={styles['badge']}>
            {say({ en: 'AI portrait', ar: 'صورة بالذكاء الاصطناعي' })}
          </span>
        }
      >
        <div className={styles['pair']}>
          <PhotoField
            field="childhood.bride"
            label={say({
              en: `${bride || 'The bride'} as a child`,
              ar: `${bride || 'العروس'} في طفولتها`,
            })}
            maxSide={504 /* FLUX.2 on Workers AI takes references under 512×512 (lib/ai) */}
            aspect={3 / 4}
            matchFrame
            isPrivate
            focus={false}
          />
          <PhotoField
            field="childhood.groom"
            label={say({
              en: `${groom || 'The groom'} as a child`,
              ar: `${groom || 'العريس'} في طفولته`,
            })}
            maxSide={504 /* FLUX.2 on Workers AI takes references under 512×512 (lib/ai) */}
            aspect={3 / 4}
            matchFrame
            isPrivate
            focus={false}
          />
        </div>
        <p className={styles['note']}>
          {say({
            en: 'Choose one clear, front-facing photo of each child. The originals stay private. When you publish, we use them only to create the portrait that opens your story. Add at least one paragraph below to go with it.',
            ar: 'اختارا لكلّ منكما صورة طفولة فردية يظهر فيها الوجه بوضوح من الأمام. تبقى الصورتان خاصّتين ولا نستخدمهما إلا لإنشاء الصورة المشتركة عند النشر. ستفتتح الصورة حكايتكما، فأضيفا فقرة واحدة على الأقل أدناه.',
          })}
        </p>
        <PortraitStatus />
        {portrait && (
          <figure className={styles['portraitResult']}>
            {/* eslint-disable-next-line @next/next/no-img-element -- uploaded media, sized by the record */}
            <img
              src={photoUrl(portrait)}
              width={portrait.width}
              height={portrait.height}
              alt={say({
                en: 'Your portrait: the two of you as children',
                ar: 'صورة تجمعكما طفلين',
              })}
            />
            <figcaption>
              {say({
                en: 'Your portrait opens your story. Change a photo and we paint a new one when you publish.',
                ar: 'بهذه الصورة تبدأ حكايتكما. إذا غيّرت إحدى الصورتين، فسنُعدّ صورة جديدة عند النشر.',
              })}
            </figcaption>
          </figure>
        )}
        {(draft.childhood.bride ?? draft.childhood.groom) && (
          <Toggle
            field="childhood.consent"
            label={say({
              en: 'I have permission to use these photos',
              ar: 'لديّ إذن باستخدام الصورتين',
            })}
            hint={say({
              en: 'Both of you agree to these photos being used to create the portrait.',
              ar: 'أنتما موافقان على استخدام الصورتين لإنشاء صورة تجمعكما.',
            })}
          />
        )}
      </Card>

      <Card
        title={say({ en: 'How it began', ar: 'كيف بدأت حكايتكما؟' })}
        description={say({
          en: 'A few short paragraphs. Each one gets its own moment on screen.',
          ar: 'اكتبا بضع فقرات قصيرة. ستظهر كل فقرة على حدة.',
        })}
      >
        <TextField
          field="story.title"
          label={say({ en: 'Heading', ar: 'العنوان' })}
          optional
          placeholder={sample({ en: 'Our story', ar: 'حكايتنا' })}
          max={80}
        />
        {paragraphs.map((_, index) => (
          <div key={`p${String(index)}`} className={styles['listItem']}>
            <TextArea
              field={`story.paragraphs.${index}`}
              label={
                paragraphs.length > 1
                  ? say({ en: `Paragraph ${index + 1}`, ar: `الفقرة ${index + 1}` })
                  : say({ en: 'Your story', ar: 'حكايتكما' })
              }
              placeholder={
                index === 0
                  ? sample({
                      en: 'Long before we met, we were two children growing up a few streets apart…',
                      ar: 'قبل لقائنا بسنوات، كنّا نسكن على بُعد بضعة شوارع أحدنا من الآخر…',
                    })
                  : sample({
                      en: 'Years later, we stepped into the same bookshop to escape the rain…',
                      ar: 'وبعد سنوات، لجأنا إلى المكتبة نفسها هربًا من المطر…',
                    })
              }
              max={1200}
              rows={3}
            />
            {paragraphs.length > 1 && (
              <ItemTools
                label={{ en: `paragraph ${index + 1}`, ar: `الفقرة ${index + 1}` }}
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
          {say({ en: 'Add a paragraph', ar: 'أضف فقرة' })}
        </AddButton>
      </Card>

      <Card
        title={say({ en: 'Moments', ar: 'اللحظات' })}
        description={say({
          en: 'Mark the days you still talk about. You can add a photo to each one.',
          ar: 'استعيدا الأيام التي ما زلتما تذكران تفاصيلها. يمكنكما إضافة صورة لكل لحظة.',
        })}
      >
        {milestones.map((milestone, index) => (
          <div key={milestone.id} className={styles['listItem']}>
            <div className={styles['listItemHeader']}>
              <span className={styles['listItemTitle']}>
                {milestone.title.trim() ||
                  say({ en: `Moment ${index + 1}`, ar: `اللحظة ${index + 1}` })}
              </span>
              <ItemTools
                label={{ en: `moment ${index + 1}`, ar: `اللحظة ${index + 1}` }}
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
                label={say({ en: 'Year or label', ar: 'السنة أو عنوان قصير' })}
                placeholder={sample({ en: '2019', ar: '٢٠١٩' })}
                max={40}
              />
              <TextField
                field={`story.milestones.${index}.title`}
                label={say({ en: 'Title', ar: 'العنوان' })}
                placeholder={sample({ en: 'First meeting', ar: 'لقاؤنا الأول' })}
                max={80}
              />
            </div>
            <TextArea
              field={`story.milestones.${index}.text`}
              label={say({ en: 'A line about it', ar: 'ماذا حدث؟' })}
              optional
              placeholder={sample({
                en: 'We both reached for the last copy.',
                ar: 'مددنا أيدينا في اللحظة نفسها إلى النسخة الأخيرة.',
              })}
              max={400}
              rows={2}
            />
            <PhotoField
              field={`story.milestones.${index}.photo`}
              label={say({ en: 'Photo', ar: 'الصورة' })}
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
          {say({ en: 'Add a moment', ar: 'أضف لحظة' })}
        </AddButton>
      </Card>
    </>
  );
}

// ---------------------------------------------------------------------------- details

export function DetailsStep() {
  const say = useSay();
  const sample = useSample();
  const { draft, replace } = useEditor();
  const items = draft.schedule;
  return (
    <>
      <Card title={say({ en: 'Dress code & notes', ar: 'الزي والملاحظات' })}>
        <TextField
          field="details.dressCode"
          label={say({ en: 'Dress code', ar: 'الزي المقترح' })}
          optional
          placeholder={sample({ en: 'e.g. Black tie', ar: 'مثلًا: ملابس سهرة رسمية' })}
          max={120}
        />
        <TextArea
          field="details.notes"
          label={say({ en: 'Notes for guests', ar: 'ملاحظات للضيوف' })}
          optional
          placeholder={sample({
            en: 'Adults only, please.\nValet parking is available at the main entrance.',
            ar: 'الحفل للكبار فقط. شكرًا لتفهّمكم.\nتتوفّر خدمة صفّ السيارات عند المدخل الرئيسي.',
          })}
          max={600}
          rows={3}
        />
      </Card>
      <Card
        title={say({ en: 'Programme', ar: 'البرنامج' })}
        description={say({
          en: 'Let guests know what’s happening, from the welcome drinks to the last dance.',
          ar: 'شاركا ضيوفكما برنامج اليوم، من لحظة الاستقبال إلى الرقصة الأخيرة.',
        })}
      >
        {items.map((item, index) => (
          <div key={item.id} className={styles['listItem']}>
            <div className={styles['listItemHeader']}>
              <span className={styles['listItemTitle']}>
                {item.title.trim() || say({ en: `Part ${index + 1}`, ar: `الفقرة ${index + 1}` })}
              </span>
              <ItemTools
                label={{ en: `part ${index + 1}`, ar: `الفقرة ${index + 1}` }}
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
              <TextField
                field={`schedule.${index}.time`}
                label={say({ en: 'Time', ar: 'الوقت' })}
                type="time"
              />
              <TextField
                field={`schedule.${index}.title`}
                label={say({ en: 'What happens', ar: 'الفقرة' })}
                placeholder={sample({ en: 'Ceremony', ar: 'المراسم' })}
                max={80}
              />
            </div>
            <TextField
              field={`schedule.${index}.description`}
              label={say({ en: 'Detail', ar: 'تفصيل' })}
              optional
              placeholder={sample({
                en: 'Welcome drinks in the garden',
                ar: 'مشروبات ترحيبية في الحديقة',
              })}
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
          {say({ en: 'Add to the programme', ar: 'أضف فقرة إلى البرنامج' })}
        </AddButton>
      </Card>
      <Card title={say({ en: 'Directions', ar: 'الاتجاهات' })}>
        <TextArea
          field="location.directions"
          label={say({ en: 'Finding the venue', ar: 'الوصول إلى المكان' })}
          optional
          placeholder={sample({
            en: 'Enter through the garden gate. Parking is on the left.',
            ar: 'ادخلوا من بوابة الحديقة. ستجدون موقف السيارات على اليسار.',
          })}
          max={600}
          rows={2}
        />
      </Card>
      <Card title={say({ en: 'Gallery', ar: 'ألبوم الصور' })}>
        <GalleryField />
      </Card>
    </>
  );
}

// ------------------------------------------------------------------------------- rsvp

export function RsvpStep() {
  const say = useSay();
  const sample = useSample();
  const { draft } = useEditor();
  const names = coupleNames(draft);
  return (
    <>
      <Card
        title={say({ en: 'Replies', ar: 'الردود' })}
        description={say({
          en: 'Guests can RSVP right in the invitation. Their names, replies and party sizes appear in your guest list.',
          ar: 'يردّ الضيوف من الدعوة مباشرة. ستجد في قائمة الضيوف أسماءهم وردودهم وعدد الحاضرين مع كلّ منهم.',
        })}
      >
        <Toggle
          field="rsvp.method"
          values={['form', 'none']}
          label={say({ en: 'Ask guests to reply', ar: 'اطلب من الضيوف الرد' })}
          hint={say({
            en: 'Turn off to leave the RSVP out of your invitation.',
            ar: 'إذا لم تكن بحاجة إلى الردود، فأوقف هذا الخيار لإخفاء قسم تأكيد الحضور من الدعوة.',
          })}
        />
        {draft.rsvp.method === 'form' && (
          <>
            <StepperField
              field="rsvp.maxGuests"
              label={say({ en: 'People per reply', ar: 'عدد الأشخاص في كل رد' })}
              hint={say({
                en: 'The most one guest can reply for, themselves included.',
                ar: 'أقصى عدد يمكن للضيف تأكيد حضوره، بمن فيهم الضيف نفسه.',
              })}
              unit={say({ en: 'people', ar: 'أشخاص' })}
              min={1}
              max={RSVP_MAX_GUESTS}
            />
            <TextArea
              field="rsvp.message"
              label={say({ en: 'Invitation to reply', ar: 'عبارة طلب الرد' })}
              optional
              placeholder={sample({
                en: 'Will you be there? We’d love to save you a seat.',
                ar: 'هل ستشاركوننا يومنا؟ يسعدنا أن نحجز لكم مكانًا بيننا.',
              })}
              max={400}
              rows={2}
            />
            <TextField
              field="rsvp.deadline"
              label={say({ en: 'Reply by', ar: 'آخر موعد للرد' })}
              type="date"
              optional
              min={todayIn(draft.event.timeZone)}
            />
          </>
        )}
      </Card>
      <Card title={say({ en: 'Countdown', ar: 'العد التنازلي' })}>
        <Toggle
          field="countdown"
          label={say({ en: 'Show a countdown to the day', ar: 'إظهار العدّ التنازلي ليوم الزفاف' })}
          hint={say({
            en: 'Days, hours and minutes until you celebrate.',
            ar: 'الأيام والساعات والدقائق المتبقية حتى الزفاف.',
          })}
        />
      </Card>
      <Card
        title={say({ en: 'Farewell', ar: 'الختام' })}
        description={say({
          en: 'A final note from the two of you.',
          ar: 'كلمة أخيرة منكما لضيوفكما.',
        })}
      >
        <TextArea
          field="closing.message"
          label={say({ en: 'Closing message', ar: 'رسالة الختام' })}
          optional
          placeholder={sample({
            en: 'Save us a dance. We can’t wait to see you!',
            ar: 'نتطلّع إلى لقائكم والرقص معكم يوم الزفاف!',
          })}
          max={600}
          rows={2}
        />
        <TextField
          field="closing.signature"
          label={say({ en: 'Signature', ar: 'التوقيع' })}
          optional
          placeholder={sample({
            en: `With love, ${names || 'Layla & Omar'}`,
            ar: `بكل الحب، ${names || 'ليلى وعمر'}`,
          })}
          max={120}
        />
        <Toggle
          field="credit"
          label={say({ en: 'Show “Made with Everlune”', ar: 'أظهر «صُنعت مع Everlune»' })}
          hint={say({
            en: 'A small line under your RSVP, with a discount for guests who want their own.',
            ar: 'سطر أسفل تأكيد الحضور يقدّم خصمًا لمن يرغب من الضيوف في إنشاء دعوته.',
          })}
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
  const say = useSay();
  const { draft, update } = useEditor();
  const chosen = draft.gifts[who].interests;
  return (
    <Card title={title}>
      <fieldset className={styles['chips']}>
        <legend className={styles['label']}>
          {say({ en: 'Choose what fits best', ar: 'اختر ما يناسبك' })}
        </legend>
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
              {say(GIFT_LABELS[interest])}
            </label>
          ))}
        </div>
      </fieldset>
      <TextArea
        field={`gifts.${who}.note`}
        label={say({ en: 'Anything else', ar: 'أي شيء آخر' })}
        hint={say({
          en: 'What you already have, sizes, colours or brands.',
          ar: 'ما تملكانه بالفعل، أو ما تفضّلانه من مقاسات وألوان وعلامات تجارية.',
        })}
        optional
        placeholder={placeholder}
        max={GIFT_NOTE_MAX}
        rows={2}
      />
    </Card>
  );
}

export function GiftsStep() {
  const say = useSay();
  const sample = useSample();
  const { bride, groom } = useNames();
  const { draft } = useEditor();
  return (
    <>
      <Card
        title={say({ en: 'Help guests choose', ar: 'ساعدا ضيوفكما في اختيار هدية' })}
        description={say({
          en: 'Guests can open “Gift ideas” in your invitation, choose who they’re buying for and see AI suggestions based on your answers.',
          ar: 'من زر «أفكار للهدايا»، يحدّد الضيف لمن يختار الهدية، ثم يرى اقتراحات يقدّمها الذكاء الاصطناعي بناءً على إجاباتكما.',
        })}
        aside={
          <span className={styles['badge']}>
            {say({ en: 'AI ideas', ar: 'أفكار بالذكاء الاصطناعي' })}
          </span>
        }
      >
        <Toggle
          field="gifts.enabled"
          label={say({ en: 'Offer gift ideas', ar: 'اعرض أفكار الهدايا' })}
          hint={say({
            en: 'Guests see the ideas, not your answers. An idea can still hint at what you wrote.',
            ar: 'يرى الضيوف الاقتراحات فقط، وقد يستدلّون من بعضها على ما ذكرتماه في إجاباتكما.',
          })}
        />
      </Card>
      {draft.gifts.enabled && (
        <>
          <GiftWishCard
            who="bride"
            title={say({
              en: `For ${bride || 'the bride'}`,
              ar: `هدايا تناسب ${bride || 'العروس'}`,
            })}
            interests={PERSON_INTERESTS}
            placeholder={sample({
              en: 'Loves gold jewellery, not silver.',
              ar: 'تفضّل الذهب على الفضة.',
            })}
          />
          <GiftWishCard
            who="groom"
            title={say({
              en: `For ${groom || 'the groom'}`,
              ar: `هدايا تناسب ${groom || 'العريس'}`,
            })}
            interests={PERSON_INTERESTS}
            placeholder={sample({
              en: 'Already has an espresso machine.',
              ar: 'لديه بالفعل آلة لتحضير الإسبريسو.',
            })}
          />
          <GiftWishCard
            who="home"
            title={say({ en: 'For your home', ar: 'لمنزلكما' })}
            interests={HOME_INTERESTS}
            placeholder={sample({
              en: 'A small flat in warm, neutral colours.',
              ar: 'شقة صغيرة بألوان دافئة هادئة.',
            })}
          />
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------------------------- look

/** In the invitation's language: what guests will see. */
const preview = (template: TemplateId, mood: Mood, language: Language) => {
  const src = previewOf(template, mood, language);
  // Keyed by its picture: a reused <img> would go on showing the last design until the new one
  // has loaded.
  // eslint-disable-next-line @next/next/no-img-element -- small static preview
  return <img key={src} className={styles['moodImage']} src={src} alt="" loading="lazy" />;
};

export function LookStep() {
  const say = useSay();
  const { draft } = useEditor();
  const template = templateInfo(draft.template);
  return (
    <>
      <Card
        title={say({ en: 'Design', ar: 'التصميم' })}
        description={say({
          en: 'Each one has its own opening, movement and music.',
          ar: 'لكل تصميم افتتاحيته وحركته وموسيقاه.',
        })}
      >
        <Choices
          field="template"
          legend={say({ en: 'Design', ar: 'التصميم' })}
          columns={3}
          options={TEMPLATES.map(({ id, name, description }) => ({
            value: id,
            label: say(name),
            description: say(description),
            media: preview(id, draft.mood, draft.language),
          }))}
        />
      </Card>
      <Card
        title={say({
          en: `${template.name.en}, light or dark`,
          ar: `${template.name.ar}، فاتح أو داكن`,
        })}
      >
        <Choices
          field="mood"
          legend={say({ en: 'Mood', ar: 'الطابع' })}
          options={[
            {
              value: 'light',
              label: say(MOOD_LABELS.light),
              description: say(template.light),
              media: preview(template.id, 'light', draft.language),
            },
            {
              value: 'dark',
              label: say(MOOD_LABELS.dark),
              description: say(template.dark),
              media: preview(template.id, 'dark', draft.language),
            },
          ]}
        />
        <p className={styles['note']}>
          {say({
            en: 'You can still change both after you share your invitation.',
            ar: 'يمكنك تغيير التصميم وألوانه حتى بعد إرسال الدعوة.',
          })}
        </p>
      </Card>
    </>
  );
}
