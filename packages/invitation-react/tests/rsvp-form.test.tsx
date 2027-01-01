import {
  MESSAGE_KEYS,
  RSVP_NAME_MAX,
  RSVP_NOTE_MAX,
  RSVP_PHONE_MAX,
} from '@everlune/invitation-core';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { loadRsvpSheetLabels, RSVP_FORM_LIMITS, RsvpForm, rsvpLabels } from '../src/index';
import { invitation, prepare } from './helpers';

describe('RSVP form island', () => {
  it('limits fields exactly as the host’s reply schema does', () => {
    expect(RSVP_FORM_LIMITS).toEqual({
      name: RSVP_NAME_MAX,
      note: RSVP_NOTE_MAX,
      phone: RSVP_PHONE_MAX,
    });
  });

  it('keeps the guest’s name and numbers as placeholders for the island to fill', async () => {
    expect(rsvpLabels(prepare(invitation())).repliedYes).toBe('You are coming · {count}');
    const text = await loadRsvpSheetLabels('en');
    expect(text.thanksYes).toBe('Thank you, {name}!');
    expect(text.savedMany).toContain('{count}');
    expect(text.guestsHint).toBe('Count yourself, too. Up to {max} people in total.');
  });

  it('loads the form’s text in every language, word for word as the invitation’s catalog', async () => {
    for (const locale of ['en', 'ar'] as const) {
      const context = prepare(invitation({ locale }));
      const text = await loadRsvpSheetLabels(locale);
      const keys = MESSAGE_KEYS.filter((key) => key.startsWith('rsvp.form.'));
      expect(Object.keys(text)).toHaveLength(keys.length);
      for (const key of keys) {
        const loaded = (text as Record<string, string>)[key.slice('rsvp.form.'.length)];
        expect(loaded, `${locale} ${key}`).toBe(context.messages[key]);
        expect(loaded, `${locale} ${key}`).toBeTruthy();
      }
    }
  });

  it('renders a plain button on the server; the form mounts only when it is opened', () => {
    const labels = rsvpLabels(prepare(invitation({ locale: 'ar' })));
    const html = renderToStaticMarkup(
      <RsvpForm
        action={{ kind: 'form', label: 'Reply now', maxGuests: 4, endpoint: '/i/x/rsvp' }}
        labels={labels}
        buttonClassName="cta"
      />,
    );
    expect(html).toBe(
      '<button type="button" class="cta" aria-haspopup="dialog">Reply now</button>',
    );
    // Only what shows before the form opens travels with the page.
    expect(Object.keys(labels).sort()).toEqual(['locale', 'repliedNo', 'repliedYes']);
    expect(labels.locale).toBe('ar');
  });
});
