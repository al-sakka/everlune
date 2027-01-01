export { SAMPLES, getSample, type Sample } from './samples';
export { SHOWCASE_IMAGES, SHOWCASE_INVITATION, SHOWCASE_INVITATION_AR } from './showcase';

/**
 * A deliberately corrupted stored invitation (bad date, script in a name, javascript: URL).
 * Used to verify that invalid data is rejected and that public pages never leak details.
 */
export const BROKEN_INVITATION = {
  schemaVersion: 1,
  id: 'broken-invitation',
  template: { id: 'floral' },
  locale: 'en',
  couple: { partner1: { fullName: 'Eve\u202E' }, partner2: { fullName: 'Mallory' } },
  event: {
    date: '2027-02-30',
    startTime: '18:00',
    timeZone: 'Asia/Dubai',
    venue: { name: 'Nowhere', address: 'Unknown' },
  },
  sections: [{ type: 'rsvp', data: { action: { kind: 'link', url: 'javascript:alert(1)' } } }],
} as const;
