import { invitationSchema, type Invitation } from '@everlune/invitation-core';
import type { Draft } from './draft';
import { STEPS, type StepId, stepOfField } from './steps';
import { toInvitation } from './to-invitation';

/**
 * Validates a draft with the engine's own invitation schema (the single source of truth for
 * limits and formats) plus the few rules only the editor knows, such as "the date has
 * passed". Errors are keyed by draft field (`event.date`, `story.milestones.1.title`) and
 * worded for people, not developers.
 */

export type FieldErrors = Readonly<Record<string, string>>;

export interface DraftValidation {
  readonly errors: FieldErrors;
  /** The validated document, when there are no errors. */
  readonly invitation?: Invitation;
}

const REQUIRED: Record<string, string> = {
  'bride.fullName': 'Enter the bride’s full name',
  'groom.fullName': 'Enter the groom’s full name',
  'event.date': 'Choose the wedding date',
  'event.startTime': 'Choose the time guests should arrive',
  'event.timeZone': 'Choose the venue’s time zone',
  'event.venueName': 'Enter the name of the venue',
  'event.address': 'Enter the venue’s address',
};

const requiredMessage = (field: string): string => {
  if (REQUIRED[field]) return REQUIRED[field];
  if (field.startsWith('story.paragraphs.')) return 'Write a few words, or remove this paragraph';
  if (/^story\.milestones\.\d+\.label$/.test(field)) return 'Add a year or a short label';
  if (/^story\.milestones\.\d+\.title$/.test(field)) return 'Give this moment a title';
  if (/^schedule\.\d+\.time$/.test(field)) return 'Choose a time';
  if (/^schedule\.\d+\.title$/.test(field)) return 'Name this part of the day';
  return 'This field is required';
};

/** Rewrites an engine schema message for the field it belongs to. */
export const friendlyMessage = (field: string, message: string): string => {
  if (message === 'Must not be empty') return requiredMessage(field);
  const max = /^Must be at most (\d+) characters$/.exec(message);
  if (max) return `Keep it under ${max[1]} characters`;
  if (message.startsWith('Must be a date in')) {
    return field === 'event.date' ? requiredMessage(field) : 'Choose a date';
  }
  if (message === 'Not a valid calendar date') return 'Choose a real date';
  if (message.startsWith('Must be a 24-hour time')) {
    return field === 'event.startTime' ? requiredMessage(field) : 'Choose a time';
  }
  if (message === 'End time must differ from start time') {
    return 'The end time must be different from the start time';
  }
  if (message.startsWith('Must be an absolute https://')) {
    return 'Paste a full link that starts with https://';
  }
  if (message === 'Must be a valid email address') return 'Enter a valid email address';
  if (message.startsWith('Must be an international number')) {
    return 'Enter a valid phone number, for example 50 123 4567';
  }
  if (message === 'Line breaks are not allowed here') return 'Keep this on one line';
  if (message === 'Unknown IANA time zone') return requiredMessage('event.timeZone');
  if (message.startsWith('Contains'))
    return 'Remove the hidden formatting characters from this text';
  return message;
};

/** Finds the draft field for a document path, trying ever shorter prefixes. */
const fieldFor = (path: readonly PropertyKey[], origin: ReadonlyMap<string, string>) => {
  const parts = path.map(String);
  for (let length = parts.length; length > 0; length -= 1) {
    const field = origin.get(parts.slice(0, length).join('.'));
    if (field) return field;
  }
  return undefined;
};

export interface ValidateOptions {
  /** Today's date at the customer (`YYYY-MM-DD`); dates before it are rejected. */
  readonly today?: string;
  /** Invitation id to validate with (the chosen link). */
  readonly id?: string;
}

export const validateDraft = (draft: Draft, options: ValidateOptions = {}): DraftValidation => {
  const errors: Record<string, string> = {};
  const set = (field: string, message: string) => {
    errors[field] ??= message;
  };

  const { invitation, origin } = toInvitation(draft, options.id ?? 'preview');
  const parsed = invitationSchema.safeParse(invitation);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = fieldFor(issue.path, origin) ?? '_form';
      set(field, friendlyMessage(field, issue.message));
    }
  }

  // Rules only the editor knows.
  const { event, rsvp, story, childhood, gifts } = draft;
  if (options.today && /^\d{4}-\d{2}-\d{2}$/.test(event.date) && event.date < options.today) {
    set('event.date', 'This date has already passed');
  }
  if (rsvp.method !== 'none' && rsvp.deadline && event.date && rsvp.deadline > event.date) {
    set('rsvp.deadline', 'The reply date should be before the wedding');
  }
  const hasMoments = story.milestones.some((m) => m.label.trim() || m.title.trim() || m.photo);
  if (hasMoments && !story.paragraphs.some((p) => p.trim())) {
    set('story.paragraphs.0', 'Write a few words to go with your moments');
  }
  if ((childhood.bride ?? childhood.groom) && !childhood.consent) {
    set('childhood.consent', 'Please confirm you may use these photos');
  }

  const wishes = [gifts.bride, gifts.groom, gifts.home];
  if (gifts.enabled && !wishes.some((wish) => wish.interests.length > 0 || wish.note.trim())) {
    set('gifts.enabled', 'Choose at least one thing you would love, or turn this off');
  }

  const clean = Object.keys(errors).length === 0;
  return clean && parsed.success ? { errors, invitation: parsed.data } : { errors };
};

/** Errors grouped by step, in step order. */
export const errorsByStep = (errors: FieldErrors): Partial<Record<StepId, string[]>> => {
  const grouped: Partial<Record<StepId, string[]>> = {};
  for (const step of STEPS) {
    const fields = Object.keys(errors).filter((field) => stepOfField(field) === step.id);
    if (fields.length > 0) grouped[step.id] = fields;
  }
  return grouped;
};

/** Local calendar date (`YYYY-MM-DD`) of a moment, in the runtime's time zone. */
export const localDate = (moment: Date = new Date()): string => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${moment.getFullYear()}-${pad(moment.getMonth() + 1)}-${pad(moment.getDate())}`;
};
