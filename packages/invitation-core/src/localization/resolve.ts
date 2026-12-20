import { InvitationError } from '../errors';
import { err, ok, type Result } from '../result';
import type { Invitation } from '../schemas/invitation';
import type { TemplateManifest } from '../schemas/manifest';
import { getFormatters, type Formatters } from './format';
import { LOCALE_DEFINITIONS, type LocaleDefinition } from './locales';
import { ENGINE_MESSAGES } from './messages/index';
import type { MessageCatalog } from './translate';

export interface ResolvedLocale {
  readonly definition: LocaleDefinition;
  readonly formatters: Formatters;
  /** Engine catalog overlaid with the template's catalog for this locale. */
  readonly messages: MessageCatalog;
}

export const resolveLocale = (
  invitation: Invitation,
  manifest: TemplateManifest,
): Result<ResolvedLocale, InvitationError> => {
  const { locale } = invitation;
  if (!manifest.supportedLocales.includes(locale)) {
    return err(
      new InvitationError(
        'LOCALE_NOT_SUPPORTED',
        `Template "${manifest.id}" does not support locale "${locale}" (supports: ${manifest.supportedLocales.join(', ')})`,
      ),
    );
  }
  return ok({
    definition: LOCALE_DEFINITIONS[locale],
    formatters: getFormatters(locale, invitation.settings.numerals),
    messages: Object.freeze({ ...ENGINE_MESSAGES[locale], ...manifest.messages[locale] }),
  });
};
