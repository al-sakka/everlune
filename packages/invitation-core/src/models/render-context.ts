import type { DateParts } from '../localization/format';
import type { Locale, LocaleDefinition, TextDirection } from '../localization/locales';
import type { MessageCatalog } from '../localization/translate';
import type { RsvpAction } from '../schemas/sections';
import type { SectionType } from '../sections/definitions';
import type { ResolvedTheme } from '../themes/resolve';
import type { Diagnostic } from './diagnostics';

/**
 * The render context is the single input to a template. It is plain, serialisable data:
 * every string is already localised, every image already resolved, every fallback already
 * applied. Templates make presentation decisions only.
 */

export interface ResolvedImage {
  readonly src: string;
  /** Responsive candidates (`url 640w, ...`). Absent when no optimiser is configured. */
  readonly srcSet?: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  /** CSS `object-position` derived from the focal point. */
  readonly objectPosition: string;
  readonly placeholderColor?: string;
}

export interface ResolvedPerson {
  /** Name for display typography (`displayName` or `fullName`). */
  readonly name: string;
  readonly fullName: string;
  readonly family?: string;
}

export interface ResolvedEvent {
  /** `YYYY-MM-DD`, for `<time dateTime>`. */
  readonly isoDate: string;
  readonly startTime: string;
  readonly endTime?: string;
  readonly timeZone: string;
  readonly dateLong: string;
  readonly dateMedium: string;
  readonly dateParts: DateParts;
  readonly startTimeLabel: string;
  readonly endTimeLabel?: string;
  /** Absolute start instant (ms since epoch). */
  readonly startsAt: number;
  /** Absolute end instant; rolls over to the next day when the end time is before the start. */
  readonly endsAt?: number;
  readonly venue: {
    readonly name: string;
    readonly address: string;
    /** Provided map link, or a search link derived from name + address. */
    readonly mapUrl: string;
  };
}

interface SectionBase<T extends SectionType> {
  readonly type: T;
  /** Localised heading: the customer's title, or the (template-overridable) default. */
  readonly title: string;
}

export interface HeroSection extends SectionBase<'hero'> {
  readonly image?: ResolvedImage;
  readonly tagline?: string;
  readonly showDate: boolean;
  readonly showVenue: boolean;
}

export interface CoupleSection extends SectionBase<'couple'> {
  readonly intro?: string;
  readonly partner1: { readonly photo?: ResolvedImage; readonly bio?: string };
  readonly partner2: { readonly photo?: ResolvedImage; readonly bio?: string };
}

export interface StorySection extends SectionBase<'story'> {
  /** The couple as children, side by side; opens the story. */
  readonly childhood?: ResolvedImage;
  readonly paragraphs: readonly string[];
  readonly milestones: readonly {
    readonly label: string;
    readonly title: string;
    readonly text?: string;
    readonly photo?: ResolvedImage;
  }[];
}

export interface CountdownSection extends SectionBase<'countdown'> {
  readonly targetEpochMs: number;
  readonly showSeconds: boolean;
}

export interface DetailsSection extends SectionBase<'details'> {
  readonly dressCode?: string;
  readonly notes?: string;
  /** Localised time or time range, depending on `showEndTime`. */
  readonly timeLabel: string;
  readonly calendarUrl?: string;
}

export interface LocationSection extends SectionBase<'location'> {
  readonly directions?: string;
  readonly mapUrl?: string;
}

export interface GallerySection extends SectionBase<'gallery'> {
  readonly images: readonly ResolvedImage[];
}

export interface ScheduleSection extends SectionBase<'schedule'> {
  readonly items: readonly {
    readonly time: string;
    readonly timeLabel: string;
    readonly title: string;
    readonly description?: string;
  }[];
}

export interface RsvpSection extends SectionBase<'rsvp'> {
  readonly message?: string;
  readonly deadline?: { readonly isoDate: string; readonly label: string };
  readonly action: RsvpLinkAction | RsvpFormAction;
}

/** A reply made elsewhere: a link, email, call or WhatsApp message. */
export interface RsvpLinkAction {
  readonly kind: Exclude<RsvpAction['kind'], 'form'>;
  readonly href: string;
  readonly label: string;
}

/**
 * A reply made in the invitation: a form the guest fills in. `endpoint` is where the host
 * receives replies (POST); without one (examples, previews) the form works but saves nothing.
 */
export interface RsvpFormAction {
  readonly kind: 'form';
  readonly label: string;
  readonly maxGuests: number;
  readonly endpoint?: string;
}

export interface ClosingSection extends SectionBase<'closing'> {
  readonly message?: string;
  readonly signature?: string;
}

export type ResolvedSection =
  | HeroSection
  | CoupleSection
  | StorySection
  | CountdownSection
  | DetailsSection
  | LocationSection
  | GallerySection
  | ScheduleSection
  | RsvpSection
  | ClosingSection;

export type ResolvedSectionOf<T extends SectionType> = Extract<ResolvedSection, { type: T }>;

export type MotionLevel = 'full' | 'reduced' | 'none';

export interface RenderContext {
  readonly invitationId: string;
  readonly template: { readonly id: string; readonly version: string; readonly preset?: string };
  readonly locale: LocaleDefinition & { readonly intlLocale: string };
  readonly document: {
    readonly lang: Locale;
    readonly dir: TextDirection;
    readonly title: string;
    readonly description: string;
  };
  readonly couple: {
    readonly partner1: ResolvedPerson;
    readonly partner2: ResolvedPerson;
  };
  readonly event: ResolvedEvent;
  readonly sections: readonly ResolvedSection[];
  readonly theme: ResolvedTheme;
  readonly motion: MotionLevel;
  /** The couple allows a small host credit on the last scene (`InvitationView`'s `footer`). */
  readonly credit: boolean;
  /**
   * Where the host answers with gift ideas (POST), when the couple asked for it. Their wishes stay
   * out of the context: it can reach the page's source, and they are not for display.
   */
  readonly giftsUrl?: string;
  readonly messages: MessageCatalog;
  readonly diagnostics: readonly Diagnostic[];
}
