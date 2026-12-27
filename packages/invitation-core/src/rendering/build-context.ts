import type { Formatters } from '../localization/format';
import { wallClockToEpochMs } from '../localization/timezone';
import { translate, type MessageCatalog } from '../localization/translate';
import type {
  RenderContext,
  ResolvedEvent,
  ResolvedPerson,
  ResolvedSection,
} from '../models/render-context';
import type { Diagnostic } from '../models/diagnostics';
import type { Invitation, Person } from '../schemas/invitation';
import type { TemplateManifest } from '../schemas/manifest';
import type { Section } from '../schemas/sections';
import type { ResolvedTheme } from '../themes/resolve';
import type { LocaleDefinition } from '../localization/locales';
import { resolveImage, type ImageResolver } from './images';
import { mapSearchUrl, rsvpHref } from './links';

export interface BuildContextInput {
  readonly invitation: Invitation;
  readonly manifest: TemplateManifest;
  readonly locale: LocaleDefinition;
  readonly formatters: Formatters;
  readonly messages: MessageCatalog;
  readonly theme: ResolvedTheme;
  readonly sections: readonly Section[];
  readonly diagnostics: readonly Diagnostic[];
  readonly resolveImage: ImageResolver;
  readonly calendarUrl?: string;
  /** Where the built-in reply form sends replies, if the host stores them. */
  readonly rsvpUrl?: string;
  /** Where the host answers with gift ideas. */
  readonly giftsUrl?: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

const resolvePerson = (person: Person): ResolvedPerson => ({
  name: person.displayName ?? person.fullName,
  fullName: person.fullName,
  ...(person.family === undefined ? {} : { family: person.family }),
});

const resolveEvent = (invitation: Invitation, formatters: Formatters): ResolvedEvent => {
  const { event } = invitation;
  const startsAt = wallClockToEpochMs(event.date, event.startTime, event.timeZone);
  let endsAt: number | undefined;
  if (event.endTime !== undefined) {
    endsAt = wallClockToEpochMs(event.date, event.endTime, event.timeZone);
    if (endsAt <= startsAt) endsAt += DAY_MS; // celebrations that run past midnight
  }
  return {
    isoDate: event.date,
    startTime: event.startTime,
    ...(event.endTime === undefined ? {} : { endTime: event.endTime }),
    timeZone: event.timeZone,
    dateLong: formatters.dateLong(event.date),
    dateMedium: formatters.dateMedium(event.date),
    dateParts: formatters.dateParts(event.date),
    startTimeLabel: formatters.time(event.startTime),
    ...(event.endTime === undefined ? {} : { endTimeLabel: formatters.time(event.endTime) }),
    startsAt,
    ...(endsAt === undefined ? {} : { endsAt }),
    venue: {
      name: event.venue.name,
      address: event.venue.address,
      mapUrl: event.venue.mapUrl ?? mapSearchUrl(event.venue.name, event.venue.address),
    },
  };
};

const optional = <K extends string, V>(key: K, value: V | undefined): Partial<Record<K, V>> =>
  (value === undefined ? {} : { [key]: value }) as Partial<Record<K, V>>;

/** Maps validated section data to presentation-ready data. Exhaustive over section types. */
const resolveSection = (
  section: Section,
  input: BuildContextInput,
  event: ResolvedEvent,
  names: string,
): ResolvedSection => {
  const { messages, formatters } = input;
  const image = (asset: Parameters<typeof resolveImage>[0]) =>
    resolveImage(asset, input.resolveImage);

  switch (section.type) {
    case 'hero':
      return {
        type: 'hero',
        title: names,
        ...optional('image', section.data.image && image(section.data.image)),
        ...optional('tagline', section.data.tagline),
        showDate: section.options.showDate,
        showVenue: section.options.showVenue,
      };
    case 'couple': {
      const partner = (p: typeof section.data.partner1) => ({
        ...optional('photo', p.photo && image(p.photo)),
        ...optional('bio', p.bio),
      });
      return {
        type: 'couple',
        title: translate(messages, 'section.couple.title'),
        ...optional('intro', section.data.intro),
        partner1: partner(section.data.partner1),
        partner2: partner(section.data.partner2),
      };
    }
    case 'story':
      return {
        type: 'story',
        title: section.data.title ?? translate(messages, 'section.story.title'),
        ...optional('childhood', section.data.childhood && image(section.data.childhood)),
        paragraphs: section.data.paragraphs,
        milestones: section.data.milestones.map((m) => ({
          label: m.label,
          title: m.title,
          ...optional('text', m.text),
          ...optional('photo', m.photo && image(m.photo)),
        })),
      };
    case 'countdown':
      return {
        type: 'countdown',
        title: section.data.title ?? translate(messages, 'section.countdown.title'),
        targetEpochMs: event.startsAt,
        showSeconds: section.options.showSeconds,
      };
    case 'details': {
      const showRange = section.options.showEndTime && event.endTimeLabel !== undefined;
      return {
        type: 'details',
        title: section.data.title ?? translate(messages, 'section.details.title'),
        ...optional('dressCode', section.data.dressCode),
        ...optional('notes', section.data.notes),
        timeLabel: showRange
          ? translate(messages, 'details.timeRange', {
              start: event.startTimeLabel,
              end: event.endTimeLabel ?? '',
            })
          : event.startTimeLabel,
        ...optional(
          'calendarUrl',
          section.options.showCalendarLink ? input.calendarUrl : undefined,
        ),
      };
    }
    case 'location':
      return {
        type: 'location',
        title: section.data.title ?? translate(messages, 'section.location.title'),
        ...optional('directions', section.data.directions),
        ...optional('mapUrl', section.options.showMapLink ? event.venue.mapUrl : undefined),
      };
    case 'gallery':
      return {
        type: 'gallery',
        title: section.data.title ?? translate(messages, 'section.gallery.title'),
        images: section.data.images.map(image),
      };
    case 'schedule':
      return {
        type: 'schedule',
        title: section.data.title ?? translate(messages, 'section.schedule.title'),
        items: section.data.items.map((item) => ({
          time: item.time,
          timeLabel: formatters.time(item.time),
          title: item.title,
          ...optional('description', item.description),
        })),
      };
    case 'rsvp': {
      const { action, deadline } = section.data;
      return {
        type: 'rsvp',
        title: section.data.title ?? translate(messages, 'section.rsvp.title'),
        ...optional('message', section.data.message),
        ...optional(
          'deadline',
          deadline === undefined
            ? undefined
            : { isoDate: deadline, label: formatters.dateMedium(deadline) },
        ),
        action:
          action.kind === 'form'
            ? {
                kind: 'form',
                label: translate(messages, 'rsvp.action.form'),
                maxGuests: action.maxGuests,
                ...optional('endpoint', input.rsvpUrl),
              }
            : {
                kind: action.kind,
                href: rsvpHref(action, translate(messages, 'rsvp.emailSubject', { names })),
                label: translate(messages, `rsvp.action.${action.kind}`),
              },
      };
    }
    case 'closing':
      return {
        type: 'closing',
        title: translate(messages, 'section.closing.title'),
        ...optional('message', section.data.message),
        ...optional('signature', section.data.signature),
      };
  }
};

/** Final pipeline stage: assembles the immutable, serialisable render context. */
export const buildRenderContext = (input: BuildContextInput): RenderContext => {
  const { invitation, manifest, locale, formatters, messages, theme } = input;
  const partner1 = resolvePerson(invitation.couple.partner1);
  const partner2 = resolvePerson(invitation.couple.partner2);
  const names = translate(messages, 'couple.names', {
    partner1: partner1.name,
    partner2: partner2.name,
  });
  const event = resolveEvent(invitation, formatters);

  return {
    invitationId: invitation.id,
    template: {
      id: manifest.id,
      version: manifest.version,
      ...optional('preset', theme.preset),
    },
    locale: { ...locale, intlLocale: formatters.intlLocale },
    document: {
      lang: locale.code,
      dir: locale.dir,
      title: translate(messages, 'meta.title', { names, date: event.dateMedium }),
      description: translate(messages, 'meta.description', {
        names,
        date: event.dateLong,
        venue: event.venue.name,
      }),
    },
    couple: { partner1, partner2 },
    event,
    sections: input.sections.map((section) => resolveSection(section, input, event, names)),
    theme,
    motion: invitation.settings.motion,
    credit: invitation.settings.credit,
    ...optional('giftsUrl', invitation.gifts && input.giftsUrl),
    messages,
    diagnostics: input.diagnostics,
  };
};
