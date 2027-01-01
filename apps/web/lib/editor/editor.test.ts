import { parseLook, TEMPLATE_IDS } from '../showcase-templates';
import { invitationSchema } from '@everlune/invitation-core';
import { describe, expect, it } from 'vitest';
import {
  currentPortrait,
  type Draft,
  draftMediaKeys,
  emptyDraft,
  portraitSource,
  readDraft,
} from './draft';
import { stepOfField } from './steps';
import {
  coupleNames,
  displayNameOf,
  familyLineOf,
  internationalPhone,
  toInvitation,
} from './to-invitation';
import { errorsByStep, type FieldErrors, validateDraft } from './validate';

const photo = (name: string) => ({ key: `inv/abc123/${name}.webp`, width: 1600, height: 1200 });

const complete = (): Draft => {
  const draft = emptyDraft('Asia/Dubai');
  draft.bride = { fullName: 'Layla Haddad', displayName: '', family: '' };
  draft.groom = { fullName: 'Omar Khalil', displayName: 'Omar', family: 'Son of the Khalils' };
  draft.event = {
    date: '2027-06-12',
    startTime: '18:30',
    endTime: '23:00',
    timeZone: 'Asia/Dubai',
    venueName: 'The Pearl Garden',
    address: 'Jumeirah Beach Road\nDubai',
    mapUrl: '',
  };
  return draft;
};

describe('permission to show the invitation in ads', () => {
  it('is off for new drafts and for drafts saved before it existed', () => {
    const { promotion, ...earlier } = complete();
    expect(promotion).toBe(false);
    expect(readDraft(earlier).promotion).toBe(false);
    expect(readDraft({ ...earlier, promotion: 'yes' }).promotion).toBe(false);
    expect(readDraft({ ...earlier, promotion: true }).promotion).toBe(true);
  });
});

describe('draft → invitation', () => {
  it('produces a valid Floral invitation from the essentials alone', () => {
    const { invitation } = toInvitation(complete(), 'layla-and-omar');
    const parsed = invitationSchema.safeParse(invitation);
    expect(parsed.success).toBe(true);
    expect(invitation.template.id).toBe('floral');
    expect(invitation.sections.map((s) => s.type)).toEqual([
      'hero',
      'countdown',
      'details',
      'location',
      'rsvp',
    ]);
  });

  it('uses the chosen template and mood', () => {
    for (const template of TEMPLATE_IDS) {
      const { invitation } = toInvitation({ ...complete(), template, mood: 'dark' }, 'x-and-y');
      expect(invitation.template.id).toBe(template);
      expect(invitation.theme).toEqual({ preset: 'dark' });
      expect(invitationSchema.safeParse(invitation).success).toBe(true);
    }
  });

  it('includes sections only when they have content, with photos served from /media', () => {
    const draft = complete();
    draft.hero.photo = { ...photo('hero'), focus: { x: 40, y: 30 }, color: '#aabbcc' };
    draft.story.paragraphs = ['We met in a bookshop.', '  '];
    draft.story.milestones = [
      { id: 'a', label: '2019', title: 'First meeting', text: '', photo: photo('m1') },
      { id: 'b', label: '', title: '', text: '' },
    ];
    draft.gallery = [photo('g1'), photo('g2')];
    draft.closing.signature = 'With love';
    draft.mood = 'dark';
    const { invitation } = toInvitation(draft, 'x');
    expect(invitationSchema.safeParse(invitation).success).toBe(true);
    const types = invitation.sections.map((s) => s.type);
    expect(types).toEqual([
      'hero',
      'story',
      'countdown',
      'details',
      'location',
      'gallery',
      'rsvp',
      'closing',
    ]);
    const hero = invitation.sections[0];
    expect(hero?.type === 'hero' && hero.data?.image).toMatchObject({
      src: '/media/inv/abc123/hero.webp',
      alt: 'Layla & Omar',
      focalPoint: { x: 40, y: 30 },
      placeholderColor: '#aabbcc',
    });
    const story = invitation.sections[1];
    expect(story?.type === 'story' && story.data.paragraphs).toEqual(['We met in a bookshop.']);
    expect(story?.type === 'story' && story.data.milestones?.length).toBe(1);
    expect(invitation.theme).toEqual({ preset: 'dark' });
  });

  it('lets guests reply in the invitation, up to the couple’s party size', () => {
    const draft = complete();
    draft.rsvp.maxGuests = 6;
    draft.rsvp.deadline = '2027-05-01';
    const rsvp = toInvitation(draft, 'layla-and-omar').invitation.sections.find(
      (section) => section.type === 'rsvp',
    );
    expect(rsvp?.type === 'rsvp' && rsvp.data).toEqual({
      deadline: '2027-05-01',
      action: { kind: 'form', maxGuests: 6 },
    });
    draft.rsvp.method = 'none';
    expect(
      toInvitation(draft, 'layla-and-omar').invitation.sections.some((s) => s.type === 'rsvp'),
    ).toBe(false);
  });

  it('moves drafts that replied by WhatsApp, phone, email or link to the reply form', () => {
    const old = JSON.parse(JSON.stringify(complete())) as Record<string, unknown>;
    old['rsvp'] = {
      method: 'whatsapp',
      dialCode: '+971',
      phone: '050 123 4567',
      email: '',
      url: '',
      message: 'Please reply',
      whatsappText: 'Hello!',
      deadline: '',
    };
    const draft = readDraft(old);
    expect(draft.rsvp).toEqual({
      method: 'form',
      maxGuests: 4,
      message: 'Please reply',
      deadline: '',
    });
    expect(draft.bride.fullName).toBe('Layla Haddad');
  });

  it('builds international numbers from a dialling code and a local number', () => {
    expect(internationalPhone('+971', '050 123 4567')).toBe('+971501234567');
    expect(internationalPhone('+20', '0100-123-4567')).toBe('+201001234567');
    expect(internationalPhone('+971', '+966 50 123 4567')).toBe('+966501234567');
    expect(internationalPhone('+971', '00966501234567')).toBe('+966501234567');
  });

  it('works out the script names and family lines from the full names alone', () => {
    const draft = complete();
    expect(coupleNames(draft)).toBe('Layla & Omar');
    // Values stored by older drafts are ignored: everything comes from the full name.
    const { couple } = toInvitation(draft, 'x').invitation;
    expect(couple.partner1).toEqual({
      fullName: 'Layla Haddad',
      displayName: 'Layla',
      family: 'Daughter of Mr. & Mrs. Haddad',
    });
    expect(couple.partner2).toMatchObject({
      displayName: 'Omar',
      family: 'Son of Mr. & Mrs. Khalil',
    });
    // Arab naming: the rest of the name is the father's name.
    const bride = { fullName: '  Layla   Ahmed Haddad ', displayName: '', family: '' };
    expect(displayNameOf(bride)).toBe('Layla');
    expect(familyLineOf('bride', bride, 'en')).toBe('Daughter of Mr. & Mrs. Ahmed Haddad');
    expect(familyLineOf('groom', { ...bride, fullName: 'Omar' }, 'en')).toBe('');
  });
});

describe('childhood portrait', () => {
  const withPhotos = () => {
    const draft = complete();
    draft.story.paragraphs = ['We grew up a few streets apart.'];
    draft.childhood.bride = { ...photo('kid1'), key: 'inv/abc123/kid1.jpg' };
    draft.childhood.groom = { ...photo('kid2'), key: 'inv/abc123/kid2.jpg' };
    draft.childhood.consent = true;
    draft.childhood.portrait = {
      key: 'inv/abc123/portrait.jpg',
      width: 1024,
      height: 768,
      source: portraitSource(draft),
    };
    return draft;
  };
  const storyOf = (draft: Draft) => {
    const story = toInvitation(draft, 'x').invitation.sections.find((s) => s.type === 'story');
    return story?.type === 'story' ? story.data : undefined;
  };

  it('opens the story with the portrait made from the current photos', () => {
    const draft = withPhotos();
    const { invitation } = toInvitation(draft, 'x');
    expect(invitationSchema.safeParse(invitation).success).toBe(true);
    expect(storyOf(draft)?.childhood).toMatchObject({
      src: '/media/inv/abc123/portrait.jpg',
      width: 1024,
      height: 768,
      alt: 'Layla & Omar as children',
    });
    expect(draftMediaKeys(draft).public).toContain('inv/abc123/portrait.jpg');
  });

  it('leaves it out when a photo changed or consent was withdrawn', () => {
    const changed = withPhotos();
    changed.childhood.groom = { ...photo('kid3'), key: 'inv/abc123/kid3.jpg' };
    expect(currentPortrait(changed)).toBeUndefined();
    expect(storyOf(changed)?.childhood).toBeUndefined();

    const withdrawn = withPhotos();
    withdrawn.childhood.consent = false;
    expect(storyOf(withdrawn)?.childhood).toBeUndefined();
  });
});

/** Errors as an English couple reads them. */
const inEnglish = (errors: FieldErrors) =>
  Object.fromEntries(Object.entries(errors).map(([field, words]) => [field, words.en]));

describe('an Arabic invitation', () => {
  it('is written in Arabic, its names and its own words alike', () => {
    const draft = complete();
    draft.language = 'ar';
    draft.bride = { fullName: 'ليلى أحمد حداد', displayName: '', family: '' };
    draft.groom = { fullName: 'عبد الرحمن خليل', displayName: '', family: '' };
    expect(coupleNames(draft)).toBe('ليلى وعبد الرحمن');
    const { invitation, errors } = validateDraft(draft, { id: 'layla-and-omar' });
    expect(errors).toEqual({});
    expect(invitation?.locale).toBe('ar');
    expect(invitation?.couple).toMatchObject({
      partner1: { displayName: 'ليلى', family: 'كريمة السيد أحمد حداد وحرمه' },
      partner2: { displayName: 'عبد الرحمن', family: 'نجل السيد خليل وحرمه' },
    });
  });

  it('is how no draft from before began: those stay English', () => {
    expect(readDraft({ ...complete(), language: undefined }).language).toBe('en');
  });
});

describe('validation', () => {
  it('reports missing essentials on their fields, in plain words', () => {
    const { errors, invitation } = validateDraft(emptyDraft());
    expect(invitation).toBeUndefined();
    expect(inEnglish(errors)).toMatchObject({
      'bride.fullName': 'Enter the bride’s full name',
      'groom.fullName': 'Enter the groom’s full name',
      'event.date': 'Choose the wedding date',
      'event.startTime': 'Choose the time guests should arrive',
      'event.venueName': 'Enter the name of the venue',
      'event.address': 'Enter the venue’s address',
    });
    // Replies need nothing from the couple: guests answer in the invitation itself.
    expect(Object.keys(errors).filter((key) => key.startsWith('rsvp.'))).toEqual([]);
  });

  it('maps errors inside lists back to the right item', () => {
    const draft = complete();
    draft.story.paragraphs = ['', 'Our story.'];
    draft.story.milestones = [
      { id: 'a', label: '2019', title: 'Met', text: '' },
      { id: 'b', label: '2026', title: '', text: 'The proposal' },
    ];
    draft.schedule = [{ id: 's', time: '19:00', title: '', description: '' }];
    draft.event.mapUrl = 'maps.example.com';
    const { errors } = validateDraft(draft);
    expect(inEnglish(errors)).toEqual({
      'story.milestones.1.title': 'Give this moment a title',
      'schedule.0.title': 'Name this part of the day',
      'event.mapUrl': 'Paste a full link that starts with https://',
    });
    expect(Object.keys(errorsByStep(errors))).toEqual(['day', 'story', 'details']);
  });

  it('applies the editor’s own rules', () => {
    const draft = complete();
    draft.rsvp.deadline = '2027-07-01';
    draft.childhood.bride = photo('kid');
    const { errors } = validateDraft(draft, { today: '2027-07-01' });
    expect(inEnglish(errors)).toEqual({
      'event.date': 'This date has already passed',
      'rsvp.deadline': 'Choose a reply deadline on or before the wedding day',
      'childhood.consent': 'Please confirm you may use these photos',
    });
  });

  it('returns the validated document when the draft is complete', () => {
    const result = validateDraft(complete(), { today: '2027-01-01', id: 'layla-and-omar' });
    expect(result.errors).toEqual({});
    expect(result.invitation?.id).toBe('layla-and-omar');
  });
});

describe('gift ideas', () => {
  it('publishes what the couple would love only when they offer gift ideas', () => {
    const draft = complete();
    draft.gifts.groom = { interests: ['coffee'], note: 'Has a grinder' };
    expect(validateDraft(draft).invitation?.gifts).toBeUndefined();
    draft.gifts.enabled = true;
    expect(validateDraft(draft).invitation?.gifts).toEqual({
      partner1: { interests: [] },
      partner2: { interests: ['coffee'], note: 'Has a grinder' },
      home: { interests: [] },
    });
  });

  it('asks for at least one wish, and points at a note that is too long', () => {
    const draft = complete();
    draft.gifts.enabled = true;
    expect(validateDraft(draft).errors).toHaveProperty(['gifts.enabled']);
    draft.gifts.bride.note = 'x'.repeat(201);
    expect(inEnglish(validateDraft(draft).errors)).toEqual({
      'gifts.bride.note': 'Use up to 200 characters',
    });
    expect(stepOfField('gifts.bride.note')).toBe('gifts');
  });

  it('keeps drafts from before gift ideas, and drops interests it does not know', () => {
    const { gifts, ...before } = complete();
    expect(readDraft(before)).toEqual({ ...before, gifts });
    const odd = { ...gifts, home: { interests: ['kitchen', 'yacht', 'kitchen'], note: '' } };
    expect(readDraft({ ...before, gifts: odd }).gifts.home.interests).toEqual(['kitchen']);
  });
});

describe('draft storage', () => {
  it('reads back what it saves and rejects foreign media keys', () => {
    const draft = complete();
    draft.gallery = [photo('g1')];
    expect(readDraft(JSON.parse(JSON.stringify(draft)))).toEqual(draft);
    const tampered = { ...draft, gallery: [{ key: '../../etc/passwd', width: 1, height: 1 }] };
    expect(readDraft(tampered)).toEqual(emptyDraft());
  });

  it('reads drafts from before the choice of template, or with an unknown one, as Floral', () => {
    const old: Partial<Draft> = { ...complete(), mood: 'dark' };
    delete old.template;
    expect(readDraft(old)).toEqual({ ...complete(), mood: 'dark' });
    expect(readDraft({ ...complete(), template: 'retired' })).toEqual(complete());
  });

  it('starts in the look carried from an example', () => {
    const draft = emptyDraft('Asia/Dubai', { template: 'pearl', mood: 'dark' });
    expect(readDraft(draft)).toMatchObject({ template: 'pearl', mood: 'dark' });
    expect(parseLook('pearl', 'dark')).toEqual({ template: 'pearl', mood: 'dark' });
    expect(parseLook('dunes')).toEqual({ template: 'dunes', mood: 'light' });
    expect(parseLook('luxury', 'dark')).toBeUndefined();
    expect(parseLook(['pearl'])).toBeUndefined();
  });

  it('lists public and private media keys', () => {
    const draft = complete();
    draft.hero.photo = photo('hero');
    draft.childhood.groom = photo('kid');
    expect(draftMediaKeys(draft)).toEqual({
      public: ['inv/abc123/hero.webp'],
      private: ['inv/abc123/kid.webp'],
    });
  });

  it('assigns fields to steps', () => {
    expect(stepOfField('event.venueName')).toBe('day');
    expect(stepOfField('story.milestones.2.title')).toBe('story');
    expect(stepOfField('gallery.3')).toBe('details');
  });
});
