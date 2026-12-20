import type { MessageKey, TemplateMessageKey } from './messages/index';

export type AnyMessageKey = MessageKey | TemplateMessageKey;
/** Resolved catalog for one locale: engine messages overlaid with the template's messages. */
export type MessageCatalog = Readonly<Record<string, string>>;
export type MessageValues = Readonly<Record<string, string>>;

export type MessagePart =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'value'; readonly name: string; readonly text: string };

const PLACEHOLDER = /\{([a-zA-Z0-9_]+)\}/g;

export class MessageError extends Error {
  override readonly name = 'MessageError';
}

const lookup = (catalog: MessageCatalog, key: AnyMessageKey): string => {
  const message = catalog[key];
  if (message === undefined) {
    throw new MessageError(`Missing message "${key}"`);
  }
  return message;
};

/**
 * Splits a message into literal text and interpolated values. Adapters use the parts to
 * isolate user-provided values (e.g. wrap them in <bdi>) so mixed-direction text renders correctly.
 */
export const translateParts = (
  catalog: MessageCatalog,
  key: AnyMessageKey,
  values: MessageValues = {},
): MessagePart[] => {
  const message = lookup(catalog, key);
  const parts: MessagePart[] = [];
  let cursor = 0;
  for (const match of message.matchAll(PLACEHOLDER)) {
    const [token, name] = match as unknown as [string, string];
    const index = match.index;
    if (index > cursor) parts.push({ kind: 'text', text: message.slice(cursor, index) });
    const value = values[name];
    if (value === undefined) {
      throw new MessageError(`Message "${key}" requires value "${name}"`);
    }
    parts.push({ kind: 'value', name, text: value });
    cursor = index + token.length;
  }
  if (cursor < message.length) parts.push({ kind: 'text', text: message.slice(cursor) });
  return parts;
};

/** Plain-string translation, for attributes and metadata where markup is not possible. */
export const translate = (
  catalog: MessageCatalog,
  key: AnyMessageKey,
  values: MessageValues = {},
): string =>
  translateParts(catalog, key, values)
    .map((part) => part.text)
    .join('');

/** Placeholder names used by a message (for validating template catalogs). */
export const placeholdersOf = (message: string): string[] =>
  [...message.matchAll(PLACEHOLDER)].map((match) => match[1] ?? '');
