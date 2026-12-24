import { describe, expect, it } from 'vitest';
import {
  createRenderPipeline,
  invitationSchema,
  RSVP_MAX_GUESTS,
  rsvpReplySchema,
} from '../src/index';
import { testInvitation, testRegistry } from './helpers';

const withForm = (maxGuests = 4) =>
  testInvitation({
    sections: [
      { type: 'hero' },
      {
        type: 'rsvp',
        data: { deadline: '2027-05-01', action: { kind: 'form', maxGuests } },
      },
    ],
  });

const formAction = (rsvpUrl?: (id: string) => string | undefined) => {
  const pipeline = createRenderPipeline({
    registry: testRegistry(),
    ...(rsvpUrl ? { rsvpUrl } : {}),
  });
  const result = pipeline.prepareContext(withForm(6));
  if (!result.ok) throw result.error;
  const rsvp = result.value.context.sections.find((section) => section.type === 'rsvp');
  if (rsvp?.type !== 'rsvp') throw new Error('no rsvp section');
  return rsvp.action;
};

describe('the built-in reply form', () => {
  it('is an RSVP action with the couple’s party-size limit', () => {
    expect(invitationSchema.safeParse(withForm(1)).success).toBe(true);
    expect(invitationSchema.safeParse(withForm(RSVP_MAX_GUESTS)).success).toBe(true);
    expect(invitationSchema.safeParse(withForm(0)).success).toBe(false);
    expect(invitationSchema.safeParse(withForm(RSVP_MAX_GUESTS + 1)).success).toBe(false);
    expect(invitationSchema.safeParse(withForm(2.5)).success).toBe(false);
  });

  it('carries its label, limit and the host’s endpoint into the render context', () => {
    expect(formAction((id) => `/i/${id}/rsvp`)).toEqual({
      kind: 'form',
      label: 'Reply now',
      maxGuests: 6,
      endpoint: '/i/layla-and-omar/rsvp',
    });
  });

  it('has no endpoint for examples, so the form saves nothing', () => {
    expect(formAction(() => undefined)).not.toHaveProperty('endpoint');
    expect(formAction()).not.toHaveProperty('endpoint');
  });
});

describe('a guest’s reply', () => {
  const reply = { attending: true, name: '  Sara Ahmed ', guests: 3 };

  it('accepts a name and party size, trimming what guests type', () => {
    const parsed = rsvpReplySchema.parse({ ...reply, phone: ' +971 50 123 4567 ', note: '' });
    expect(parsed).toMatchObject({
      attending: true,
      name: 'Sara Ahmed',
      guests: 3,
      phone: '+971 50 123 4567',
      note: '',
    });
  });

  it('counts the guest: at least one when coming, none when declining', () => {
    expect(rsvpReplySchema.safeParse({ ...reply, guests: 0 }).success).toBe(false);
    expect(rsvpReplySchema.safeParse({ ...reply, attending: false, guests: 0 }).success).toBe(true);
    expect(rsvpReplySchema.safeParse({ ...reply, attending: false, guests: 2 }).success).toBe(
      false,
    );
    expect(rsvpReplySchema.safeParse({ ...reply, guests: RSVP_MAX_GUESTS + 1 }).success).toBe(
      false,
    );
    expect(rsvpReplySchema.safeParse({ ...reply, guests: 1.5 }).success).toBe(false);
  });

  it('turns away empty names, odd phone numbers, long notes and hidden characters', () => {
    expect(rsvpReplySchema.safeParse({ ...reply, name: '   ' }).success).toBe(false);
    expect(rsvpReplySchema.safeParse({ ...reply, name: 'x'.repeat(81) }).success).toBe(false);
    expect(rsvpReplySchema.safeParse({ ...reply, name: 'Sara\u202Eevil' }).success).toBe(false);
    expect(rsvpReplySchema.safeParse({ ...reply, phone: 'call me' }).success).toBe(false);
    expect(rsvpReplySchema.safeParse({ ...reply, note: 'x'.repeat(301) }).success).toBe(false);
    expect(rsvpReplySchema.safeParse({ ...reply, note: 'Line one\nLine two' }).success).toBe(true);
  });

  it('only takes well-formed tokens and no unknown fields', () => {
    expect(rsvpReplySchema.safeParse({ ...reply, token: 'short' }).success).toBe(false);
    expect(rsvpReplySchema.safeParse({ ...reply, token: 'a'.repeat(43) }).success).toBe(true);
    expect(rsvpReplySchema.safeParse({ ...reply, admin: true }).success).toBe(false);
  });
});
