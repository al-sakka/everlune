import { invitationSchema, type Invitation } from '@everlune/invitation-core';
import type { Words } from '../language';
import type { Draft } from './draft';
import { STEPS, type StepId, stepOfField } from './steps';
import { toInvitation } from './to-invitation';

/**
 * Validates a draft with the engine's own invitation schema (the single source of truth for
 * limits and formats) plus the few rules only the editor knows, such as "the date has
 * passed". Errors are keyed by draft field (`event.date`, `story.milestones.1.title`) and
 * worded for people, not developers.
 */

export type FieldErrors = Readonly<Record<string, Words>>;

export interface DraftValidation {
  readonly errors: FieldErrors;
  /** The validated document, when there are no errors. */
  readonly invitation?: Invitation;
}

const REQUIRED: Record<string, Words> = {
  'bride.fullName': { en: 'Enter the bride’s full name', ar: 'أدخل اسم العروس الكامل' },
  'groom.fullName': { en: 'Enter the groom’s full name', ar: 'أدخل اسم العريس الكامل' },
  'event.date': { en: 'Choose the wedding date', ar: 'اختر تاريخ الزفاف' },
  'event.startTime': { en: 'Choose the time guests should arrive', ar: 'اختر وقت وصول الضيوف' },
  'event.timeZone': { en: 'Choose the venue’s time zone', ar: 'اختر المنطقة الزمنية للمكان' },
  'event.venueName': { en: 'Enter the name of the venue', ar: 'أدخل اسم المكان' },
  'event.address': { en: 'Enter the venue’s address', ar: 'أدخل عنوان المكان' },
};

const requiredMessage = (field: string): Words => {
  if (REQUIRED[field]) return REQUIRED[field];
  if (field.startsWith('story.paragraphs.'))
    return {
      en: 'Write a few words, or remove this paragraph',
      ar: 'اكتب بضع كلمات أو احذف هذه الفقرة',
    };
  if (/^story\.milestones\.\d+\.label$/.test(field))
    return { en: 'Add a year or a short label', ar: 'أضف سنة أو عنوانًا قصيرًا' };
  if (/^story\.milestones\.\d+\.title$/.test(field))
    return { en: 'Give this moment a title', ar: 'أعطِ هذه اللحظة عنوانًا' };
  if (/^schedule\.\d+\.time$/.test(field)) return { en: 'Choose a time', ar: 'اختر وقتًا' };
  if (/^schedule\.\d+\.title$/.test(field))
    return { en: 'Name this part of the day', ar: 'أعطِ هذه الفقرة اسمًا' };
  return { en: 'This field is required', ar: 'هذا الحقل مطلوب' };
};

/** Rewrites an engine schema message for the field it belongs to. */
const friendlyMessage = (field: string, message: string): Words => {
  if (message === 'Must not be empty') return requiredMessage(field);
  const max = /^Must be at most (\d+) characters$/.exec(message);
  if (max) return { en: `Keep it under ${max[1]} characters`, ar: `الحد الأقصى للأحرف: ${max[1]}` };
  if (message.startsWith('Must be a date in')) {
    return field === 'event.date'
      ? requiredMessage(field)
      : { en: 'Choose a date', ar: 'اختر تاريخًا' };
  }
  if (message === 'Not a valid calendar date')
    return { en: 'Choose a real date', ar: 'اختر تاريخًا صحيحًا' };
  if (message.startsWith('Must be a 24-hour time')) {
    return field === 'event.startTime'
      ? requiredMessage(field)
      : { en: 'Choose a time', ar: 'اختر وقتًا' };
  }
  if (message === 'End time must differ from start time') {
    return {
      en: 'The end time must be different from the start time',
      ar: 'يجب أن يختلف وقت النهاية عن وقت البداية',
    };
  }
  if (message.startsWith('Must be an absolute https://')) {
    return {
      en: 'Paste a full link that starts with https://',
      ar: 'الصق رابطًا كاملًا يبدأ بـ https://',
    };
  }
  if (message === 'Must be a valid email address')
    return { en: 'Enter a valid email address', ar: 'أدخل بريدًا إلكترونيًا صحيحًا' };
  if (message.startsWith('Must be an international number')) {
    return {
      en: 'Enter a valid phone number, for example 50 123 4567',
      ar: 'أدخل رقم هاتف صحيحًا، مثل 50 123 4567',
    };
  }
  if (message === 'Line breaks are not allowed here')
    return { en: 'Keep this on one line', ar: 'اكتب هذا في سطر واحد' };
  if (message === 'Unknown IANA time zone') return requiredMessage('event.timeZone');
  if (message.startsWith('Contains'))
    return {
      en: 'Remove the hidden formatting characters from this text',
      ar: 'احذف رموز التنسيق المخفية من هذا النص',
    };
  // Ours to put in words: an engine message nobody has met in the editor yet.
  return { en: message, ar: 'راجع هذا الحقل' };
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
  /** Today's date at the venue (`YYYY-MM-DD`); dates before it are rejected. */
  readonly today?: string;
  /** Invitation id to validate with (the chosen link). */
  readonly id?: string;
}

export const validateDraft = (draft: Draft, options: ValidateOptions = {}): DraftValidation => {
  const errors: Record<string, Words> = {};
  const set = (field: string, message: Words) => {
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
    set('event.date', { en: 'This date has already passed', ar: 'هذا التاريخ مضى' });
  }
  if (rsvp.method !== 'none' && rsvp.deadline && event.date && rsvp.deadline > event.date) {
    set('rsvp.deadline', {
      en: 'The reply date should be before the wedding',
      ar: 'يجب أن يكون موعد الرد قبل الزفاف',
    });
  }
  const hasMoments = story.milestones.some((m) => m.label.trim() || m.title.trim() || m.photo);
  if (hasMoments && !story.paragraphs.some((p) => p.trim())) {
    set('story.paragraphs.0', {
      en: 'Write a few words to go with your moments',
      ar: 'اكتب بضع كلمات ترافق لحظاتكما',
    });
  }
  if ((childhood.bride ?? childhood.groom) && !childhood.consent) {
    set('childhood.consent', {
      en: 'Please confirm you may use these photos',
      ar: 'أكّد أن لديك الحق في استخدام هاتين الصورتين',
    });
  }

  const wishes = [gifts.bride, gifts.groom, gifts.home];
  if (gifts.enabled && !wishes.some((wish) => wish.interests.length > 0 || wish.note.trim())) {
    set('gifts.enabled', {
      en: 'Choose at least one thing you would love, or turn this off',
      ar: 'اختر شيئًا واحدًا على الأقل تحبانه، أو أوقف هذا الخيار',
    });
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
