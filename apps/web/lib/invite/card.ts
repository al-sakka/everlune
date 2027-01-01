import type { Language } from '../language';
import type { TemplateId } from '../showcase-templates';
import type { Ink } from './ink';

/** What a guest's photo is drawn from: the published invitation, in short. Plain data. */
export interface CardDetails {
  readonly template: TemplateId;
  readonly couple: string;
  readonly initials: readonly [string, string];
  /** The design's own line: "invite you to celebrate their wedding". */
  readonly invite: string;
  readonly date: string;
  readonly time: string;
  readonly venue: string;
  readonly address: string;
  readonly photo?: { readonly src: string; readonly x: number; readonly y: number };
  readonly colors: {
    readonly background: string;
    readonly surface: string;
    readonly text: string;
    readonly muted: string;
    readonly primary: string;
    readonly accent: string;
    readonly border: string;
  };
  readonly fonts: Readonly<Record<'heading' | 'body' | 'accent', CardFont>>;
}

export interface CardFont {
  /** CSS variables holding the self-hosted families (lib/fonts.ts), Latin then Arabic. */
  readonly variables: readonly string[];
  readonly fallback: string;
}

/** Everything a photo shows besides the guest, and the stamp that identifies it. */
export interface CardSource {
  readonly details: CardDetails;
  /** The couple's handwritten signature; null for their names in script. */
  readonly ink: Ink | null;
  /** Guests' stored photos carry the stamp of what they were drawn from. */
  readonly stamp: string;
}

/** What came of storing a guest's photo (app/api/guest-cards). */
export type CardSaved =
  /** `full`: no more photos can be stored today. */
  | { readonly result: 'saved' | 'refused' | 'full' }
  /** The invitation or the signature has changed since: what to draw it from instead. */
  | { readonly result: 'outdated'; readonly source: CardSource };

/** Changes when the drawing does, so photos made before are drawn again. */
export const CARD_VERSION = 1;

/** A personal invitation as the couple's page shows it. */
export interface GuestInvitation {
  readonly code: string;
  readonly name: string;
  readonly signedAt: number;
  /** The signature's short number. */
  readonly number: string;
  /** When the couple last shared it; null until they do. */
  readonly sharedAt: number | null;
  /** What its stored photo was drawn from; null before there is one. */
  readonly cardStamp: string | null;
}

/** A guest's invitation as they open it, with the couple's handwritten signature. */
export interface SignedGuest extends GuestInvitation {
  readonly ink: Ink | null;
}

export const guestPath = (slug: string, code: string): string => `/i/${slug}/${code}`;

/** What goes with the photo in the chat, in the invitation's language. The link comes last, so apps make it tappable. */
export const inviteMessage = (
  guest: string,
  couple: string,
  url: string,
  language: Language,
): string =>
  ({
    en: `Dear ${guest}, ${couple} would love you to be at their wedding. This invitation is just for you: ${url}`,
    ar: `إلى ${guest}: يسعدنا حضوركم حفل زفاف ${couple}. هذه دعوة خاصة بكم: ${url}`,
  })[language];

/** The photo to send, tall like a phone, and the wide one for link previews. */
export const TALL_CARD = { width: 1080, height: 1350 } as const;
export const WIDE_CARD = { width: 1200, height: 630 } as const;
