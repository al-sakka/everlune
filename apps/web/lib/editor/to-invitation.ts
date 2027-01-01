import type {
  ImageAsset,
  Invitation,
  InvitationInput,
  SectionInput,
} from '@everlune/invitation-core';
import type { Language } from '../language';
import { currentPortrait, type Draft, type DraftPhoto } from './draft';

/**
 * Draft → invitation document (the engine's input), plus a map from every document path the
 * conversion wrote back to the draft field it came from. Validation issues on the document
 * can then be shown on the exact form field (see validate.ts).
 *
 * Empty optional fields are omitted, and sections without content are left out, so a
 * half-finished draft still produces a minimal, valid invitation once the essentials are in.
 */

/** Public URL of an uploaded photo (served by app/media/[...key]/route.ts). */
const mediaUrl = (key: string): string => `/media/${key}`;

export interface Conversion {
  readonly invitation: InvitationInput & { readonly sections: SectionInput[] };
  /** Document path (dot-joined, e.g. `sections.2.data.paragraphs.0`) → draft field. */
  readonly origin: ReadonlyMap<string, string>;
}

const filled = (value: string): boolean => value.trim().length > 0;

/*
 * Couples type only their full names. The name in large script is the first name, and the
 * family line names the parents by the rest of the name: in Arab naming that is the father's
 * name ("Layla Ahmed Haddad" → "Daughter of Mr. & Mrs. Ahmed Haddad"), and for a two-part
 * name the family name ("Omar Khalil" → "Son of Mr. & Mrs. Khalil").
 *
 * Some Arabic first names are two words: عبد الله, أبو بكر, نور الهدى, سيف الدين.
 */
const STARTS_A_NAME = /^(?:عبد|أبو|ابو|أم|ام|أمة)$/;
const ENDS_A_NAME =
  /^(?:الله|الدين|الإسلام|الاسلام|الهدى|الزهراء|العابدين|الرحمن|الحق|اليقين|النصر)$/;
/** "Son of", "daughter of" between the names, which the family line says already. */
const OF = /^(?:بن|ابن|بنت|ابنة)$/;

const nameParts = (fullName: string): { first: string; rest: string } => {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  const [one = '', two = ''] = words;
  const length = two && (STARTS_A_NAME.test(one) || ENDS_A_NAME.test(two)) ? 2 : 1;
  const rest = words.slice(length);
  if (rest.length > 1 && OF.test(rest[0] ?? '')) rest.shift();
  return { first: words.slice(0, length).join(' '), rest: rest.join(' ') };
};

/** The name in large script: the first name. */
export const displayNameOf = (person: Draft['bride']): string =>
  nameParts(person.fullName).first.slice(0, 60);

/**
 * "Daughter of Mr. & Mrs. Haddad" / "Son of Mr. & Mrs. Khalil", or "كريمة السيد أحمد حداد وحرمه";
 * empty for a one-word name.
 */
export const familyLineOf = (
  who: 'bride' | 'groom',
  person: Draft['bride'],
  language: Language,
): string => {
  const { rest } = nameParts(person.fullName);
  if (!rest) return '';
  return language === 'ar'
    ? `${who === 'bride' ? 'كريمة' : 'نجل'} السيد ${rest} وحرمه`
    : `${who === 'bride' ? 'Daughter' : 'Son'} of Mr. & Mrs. ${rest}`;
};

/** "Layla & Omar", or "ليلى وعمر": Arabic writes its "and" on the word that follows. */
export const joinNames = (names: readonly string[], language: Language): string =>
  names
    .filter(Boolean)
    .reduce(
      (joined, name) =>
        joined === ''
          ? name
          : language === 'en'
            ? `${joined} & ${name}`
            : `${joined} ${/^\p{Script=Arabic}/u.test(name) ? 'و' : 'و '}${name}`,
      '',
    );

export const coupleNames = (draft: Draft): string =>
  joinNames([displayNameOf(draft.bride), displayNameOf(draft.groom)], draft.language);

/** International number from a dialling code and a local number (`050 123 4567` → `+971501234567`). */
export const internationalPhone = (dialCode: string, local: string): string => {
  const digits = local.replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) return `+${digits.slice(1).replace(/\D/g, '')}`;
  if (digits.startsWith('00')) return `+${digits.slice(2)}`;
  const code = dialCode.replace(/\D/g, '');
  return `+${code}${digits.replace(/^0+/, '')}`;
};

const imageOf = (photo: DraftPhoto, alt: string): ImageAsset => ({
  src: mediaUrl(photo.key),
  width: photo.width,
  height: photo.height,
  alt,
  ...(photo.focus ? { focalPoint: photo.focus } : {}),
  ...(photo.color ? { placeholderColor: photo.color } : {}),
});

/** Words of our own in the invitation: what its photos show, for guests who cannot see them. */
const ALTS = {
  en: {
    couple: 'the couple',
    bride: 'The bride',
    groom: 'The groom',
    children: (names: string) => `${names} as children`,
    moment: (names: string) => `A moment in ${names}'s story`,
    gallery: (names: string, index: number, count: number) =>
      `${names}, photo ${String(index)} of ${String(count)}`,
  },
  ar: {
    couple: 'العروسان',
    bride: 'العروس',
    groom: 'العريس',
    children: (names: string) => `${names} في طفولتهما`,
    moment: (names: string) => `لحظة من حكاية ${names}`,
    gallery: (names: string, index: number, count: number) =>
      `${names}، الصورة ${String(index)} من ${String(count)}`,
  },
} as const;

/**
 * A published document with the portrait painted after it went live, or null when it has no story
 * to open. Only the portrait changes: edits the couple has not published yet stay out.
 */
export const withPortrait = (document: Invitation, portrait: DraftPhoto): Invitation | null => {
  if (!document.sections.some(({ type }) => type === 'story')) return null;
  const { partner1, partner2 } = document.couple;
  const names = joinNames(
    [partner1, partner2].map((p) => p.displayName ?? p.fullName),
    document.locale,
  );
  return {
    ...document,
    sections: document.sections.map((section) =>
      section.type === 'story'
        ? {
            ...section,
            data: {
              ...section.data,
              childhood: imageOf(portrait, ALTS[document.locale].children(names)),
            },
          }
        : section,
    ),
  };
};

export const toInvitation = (draft: Draft, id: string): Conversion => {
  const origin = new Map<string, string>();
  const at = (path: string, field: string) => origin.set(path, field);
  const words = ALTS[draft.language];
  const names = coupleNames(draft) || words.couple;

  const image = (photo: DraftPhoto, alt: string, path: string, field: string): ImageAsset => {
    at(path, field);
    return imageOf(photo, alt);
  };

  const person = (who: 'bride' | 'groom', partner: 'partner1' | 'partner2') => {
    const source = draft[who];
    const base = `couple.${partner}`;
    at(`${base}.fullName`, `${who}.fullName`);
    // Both are worked out from the full name, so their problems belong to it.
    at(`${base}.displayName`, `${who}.fullName`);
    at(`${base}.family`, `${who}.fullName`);
    const displayName = displayNameOf(source);
    const family = familyLineOf(who, source, draft.language);
    return {
      fullName: source.fullName,
      ...(displayName ? { displayName } : {}),
      ...(family ? { family } : {}),
    };
  };

  const { event } = draft;
  for (const key of ['date', 'startTime', 'endTime', 'timeZone'] as const) {
    at(`event.${key}`, `event.${key}`);
  }
  at('event.venue.name', 'event.venueName');
  at('event.venue.address', 'event.address');
  at('event.venue.mapUrl', 'event.mapUrl');

  const sections: SectionInput[] = [];
  const add = (section: SectionInput, fields: Record<string, string>) => {
    const index = sections.length;
    sections.push(section);
    for (const [path, field] of Object.entries(fields)) at(`sections.${index}.${path}`, field);
    return index;
  };

  // Hero: the opening photo of the two of them.
  const heroIndex = sections.length;
  add(
    {
      type: 'hero',
      data: {
        ...(draft.hero.photo
          ? {
              image: image(
                draft.hero.photo,
                names,
                `sections.${heroIndex}.data.image`,
                'hero.photo',
              ),
            }
          : {}),
        ...(filled(draft.hero.tagline) ? { tagline: draft.hero.tagline } : {}),
      },
      options: { showDate: true, showVenue: true },
    },
    { 'data.tagline': 'hero.tagline' },
  );

  // The couple: an introduction and a portrait of each.
  const { couple } = draft;
  if (
    filled(couple.intro) ||
    couple.bridePhoto ||
    couple.groomPhoto ||
    filled(couple.brideBio) ||
    filled(couple.groomBio)
  ) {
    const index = sections.length;
    const profile = (photo: DraftPhoto | undefined, bio: string, who: 'bride' | 'groom') => ({
      ...(photo
        ? {
            photo: image(
              photo,
              displayNameOf(draft[who]) || words[who],
              `sections.${index}.data.${who === 'bride' ? 'partner1' : 'partner2'}.photo`,
              `couple.${who}Photo`,
            ),
          }
        : {}),
      ...(filled(bio) ? { bio } : {}),
    });
    add(
      {
        type: 'couple',
        data: {
          ...(filled(couple.intro) ? { intro: couple.intro } : {}),
          partner1: profile(couple.bridePhoto, couple.brideBio, 'bride'),
          partner2: profile(couple.groomPhoto, couple.groomBio, 'groom'),
        },
      },
      {
        'data.intro': 'couple.intro',
        'data.partner1.bio': 'couple.brideBio',
        'data.partner2.bio': 'couple.groomBio',
      },
    );
  }

  // The story: paragraphs, then the moments that mattered.
  const paragraphs = draft.story.paragraphs
    .map((text, index) => ({ text, index }))
    .filter((p) => filled(p.text));
  if (paragraphs.length > 0) {
    const index = sections.length;
    const portrait = currentPortrait(draft);
    const milestones = draft.story.milestones
      .map((milestone, position) => ({ milestone, position }))
      .filter(
        ({ milestone: m }) => filled(m.label) || filled(m.title) || filled(m.text) || m.photo,
      );
    const fields: Record<string, string> = { 'data.title': 'story.title' };
    paragraphs.forEach((p, i) => (fields[`data.paragraphs.${i}`] = `story.paragraphs.${p.index}`));
    milestones.forEach(({ position: from }, i) => {
      for (const key of ['label', 'title', 'text'] as const) {
        fields[`data.milestones.${i}.${key}`] = `story.milestones.${from}.${key}`;
      }
    });
    add(
      {
        type: 'story',
        data: {
          ...(filled(draft.story.title) ? { title: draft.story.title } : {}),
          ...(portrait
            ? {
                childhood: image(
                  portrait,
                  words.children(names),
                  `sections.${index}.data.childhood`,
                  'childhood.bride',
                ),
              }
            : {}),
          paragraphs: paragraphs.map((p) => p.text),
          milestones: milestones.map(({ milestone: m, position: from }, i) => ({
            label: m.label,
            title: m.title,
            ...(filled(m.text) ? { text: m.text } : {}),
            ...(m.photo
              ? {
                  photo: image(
                    m.photo,
                    filled(m.title) ? m.title : words.moment(names),
                    `sections.${index}.data.milestones.${i}.photo`,
                    `story.milestones.${from}.photo`,
                  ),
                }
              : {}),
          })),
        },
      },
      fields,
    );
  }

  if (draft.countdown) add({ type: 'countdown' }, {});

  add(
    {
      type: 'details',
      data: {
        ...(filled(draft.details.dressCode) ? { dressCode: draft.details.dressCode } : {}),
        ...(filled(draft.details.notes) ? { notes: draft.details.notes } : {}),
      },
    },
    { 'data.dressCode': 'details.dressCode', 'data.notes': 'details.notes' },
  );

  const schedule = draft.schedule
    .map((item, position) => ({ item, position }))
    .filter(({ item }) => filled(item.time) || filled(item.title) || filled(item.description));
  if (schedule.length > 0) {
    const fields: Record<string, string> = {};
    schedule.forEach(({ position: from }, i) => {
      for (const key of ['time', 'title', 'description'] as const) {
        fields[`data.items.${i}.${key}`] = `schedule.${from}.${key}`;
      }
    });
    add(
      {
        type: 'schedule',
        data: {
          items: schedule.map(({ item }) => ({
            time: item.time,
            title: item.title,
            ...(filled(item.description) ? { description: item.description } : {}),
          })),
        },
      },
      fields,
    );
  }

  add(
    {
      type: 'location',
      data: filled(draft.location.directions) ? { directions: draft.location.directions } : {},
    },
    { 'data.directions': 'location.directions' },
  );

  if (draft.gallery.length > 0) {
    const index = sections.length;
    add(
      {
        type: 'gallery',
        data: {
          images: draft.gallery.map((photo, i) =>
            image(
              photo,
              words.gallery(names, i + 1, draft.gallery.length),
              `sections.${index}.data.images.${i}`,
              `gallery.${i}`,
            ),
          ),
        },
      },
      {},
    );
  }

  const { rsvp } = draft;
  if (rsvp.method === 'form') {
    add(
      {
        type: 'rsvp',
        data: {
          ...(filled(rsvp.message) ? { message: rsvp.message } : {}),
          ...(filled(rsvp.deadline) ? { deadline: rsvp.deadline } : {}),
          // Guests reply in the invitation; their replies reach the couple's guest list.
          action: { kind: 'form' as const, maxGuests: rsvp.maxGuests },
        },
      },
      {
        'data.message': 'rsvp.message',
        'data.deadline': 'rsvp.deadline',
        'data.action.maxGuests': 'rsvp.maxGuests',
      },
    );
  }

  if (filled(draft.closing.message) || filled(draft.closing.signature)) {
    add(
      {
        type: 'closing',
        data: {
          ...(filled(draft.closing.message) ? { message: draft.closing.message } : {}),
          ...(filled(draft.closing.signature) ? { signature: draft.closing.signature } : {}),
        },
      },
      { 'data.message': 'closing.message', 'data.signature': 'closing.signature' },
    );
  }

  const giftWish = (who: 'bride' | 'groom' | 'home', target: 'partner1' | 'partner2' | 'home') => {
    const { interests, note } = draft.gifts[who];
    at(`gifts.${target}.note`, `gifts.${who}.note`);
    return { interests, ...(filled(note) ? { note } : {}) };
  };

  const invitation: Conversion['invitation'] = {
    schemaVersion: 1,
    id,
    template: { id: draft.template },
    locale: draft.language,
    couple: { partner1: person('bride', 'partner1'), partner2: person('groom', 'partner2') },
    event: {
      date: event.date,
      startTime: event.startTime,
      ...(filled(event.endTime) ? { endTime: event.endTime } : {}),
      timeZone: event.timeZone,
      venue: {
        name: event.venueName,
        address: event.address,
        ...(filled(event.mapUrl) ? { mapUrl: event.mapUrl.trim() } : {}),
      },
    },
    sections,
    ...(draft.gifts.enabled
      ? {
          gifts: {
            partner1: giftWish('bride', 'partner1'),
            partner2: giftWish('groom', 'partner2'),
            home: giftWish('home', 'home'),
          },
        }
      : {}),
    theme: draft.mood === 'dark' ? { preset: 'dark' } : {},
    settings: {
      // ١٢ يونيو ٢٠٢٧ in Arabic, 12 June 2027 in English.
      numerals: draft.language === 'ar' ? 'native' : 'latin',
      credit: draft.credit,
    },
  };
  return { invitation, origin };
};
