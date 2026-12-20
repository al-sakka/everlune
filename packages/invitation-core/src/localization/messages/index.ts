import type { Locale } from '../locales';
import { ar } from './ar';
import { en } from './en';

export type MessageKey = keyof typeof en;
export type Messages = Readonly<Record<MessageKey, string>>;

/**
 * Template-specific keys live under the `template.` namespace so they can never
 * collide with engine keys.
 */
export type TemplateMessageKey = `template.${string}`;

export const ENGINE_MESSAGES: Readonly<Record<Locale, Messages>> = { en, ar };
export const MESSAGE_KEYS = Object.keys(en) as MessageKey[];
