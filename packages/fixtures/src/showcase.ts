import type { ImageAsset, InvitationInput } from '@everlune/invitation-core';
import images from './showcase-images.json' with { type: 'json' };

/**
 * The homepage showcase: a fictional couple whose story opens with childhood photos and ends
 * in wedding clothes, the flow the product will generate from customers' own photos.
 * Photos are CC0 (StockSnap) or Unsplash-licensed; see apps/web/public/showcase-photos/CREDITS.md.
 */

type ShowcaseImage = keyof typeof images;

const photo = (name: ShowcaseImage, alt: string, extra: Partial<ImageAsset> = {}): ImageAsset => ({
  ...images[name],
  alt,
  ...extra,
});

export const SHOWCASE_INVITATION: InvitationInput = {
  schemaVersion: 1,
  id: 'layla-and-omar-story',
  template: { id: 'luxury' },
  locale: 'en',
  couple: {
    partner1: {
      fullName: 'Layla Haddad',
      displayName: 'Layla',
      family: 'Daughter of Mr. & Mrs. Haddad',
    },
    partner2: {
      fullName: 'Omar Khalil',
      displayName: 'Omar',
      family: 'Son of Mr. & Mrs. Khalil',
    },
  },
  event: {
    date: '2027-06-12',
    startTime: '18:30',
    endTime: '23:30',
    timeZone: 'Asia/Dubai',
    venue: {
      name: 'The Pearl Garden',
      address: 'Jumeirah Beach Road\nDubai, United Arab Emirates',
      mapUrl: 'https://maps.example.com/?q=pearl-garden',
    },
  },
  sections: [
    {
      type: 'hero',
      data: {
        image: photo('hero', 'Layla and Omar back to back in “bride” and “groom” sunglasses', {
          focalPoint: { x: 50, y: 35 },
        }),
        tagline: 'Two hearts, one story',
      },
      options: { showDate: true, showVenue: true },
    },
    {
      type: 'story',
      data: {
        title: 'Our story',
        childhood: photo(
          'childhood-together',
          'Layla and Omar as children, sitting side by side on a garden bench',
        ),
        paragraphs: [
          'Long before we met, we were two children growing up a few streets apart, chasing autumn leaves and summer afternoons.',
          'It took twenty years, one rainy bookshop and the last copy of the same novel for our paths to finally cross.',
        ],
        milestones: [
          {
            label: '1996',
            title: 'Little Layla',
            text: 'Already twirling in her favourite dress.',
            photo: photo('childhood-her', 'Layla as a little girl in a polka-dot dress', {
              focalPoint: { x: 50, y: 45 },
            }),
          },
          {
            label: '1997',
            title: 'Little Omar',
            text: 'Happiest in a pile of autumn leaves.',
            photo: photo('childhood-him', 'Omar as a little boy playing in autumn leaves', {
              focalPoint: { x: 50, y: 50 },
            }),
          },
          { label: '2019', title: 'First meeting', text: 'A shared love of the same book.' },
          {
            label: '2026',
            title: 'The proposal',
            text: 'On the beach where we spent our first holiday.',
          },
          {
            label: '2027',
            title: 'Forever',
            text: 'And now, the next chapter, with you there.',
            photo: photo('couple-sunset', 'Layla and Omar in wedding clothes at sunset', {
              focalPoint: { x: 70, y: 55 },
            }),
          },
        ],
      },
    },
    {
      type: 'couple',
      data: {
        intro: 'Together with their families, we joyfully invite you to celebrate our marriage.',
        partner1: {
          photo: photo('bride', 'Layla beneath a cloud of tulle veil', {
            focalPoint: { x: 57, y: 55 },
          }),
          bio: 'Architect, early riser and keeper of the family recipes.',
        },
        partner2: {
          photo: photo('groom', 'Omar smiling in a green suit with a blush boutonnière', {
            focalPoint: { x: 50, y: 0 },
          }),
          bio: 'Musician, terrible cook and the proud owner of too many books.',
        },
      },
    },
    { type: 'countdown' },
    {
      type: 'details',
      data: {
        dressCode: 'Black tie',
        notes: 'Adults only, please.\nValet parking is available at the main entrance.',
      },
    },
    {
      type: 'location',
      data: {
        directions: 'Enter through the garden gate on Jumeirah Beach Road. Parking is on the left.',
      },
    },
    {
      type: 'gallery',
      data: {
        title: 'Moments',
        images: [
          photo('gallery-veil', 'Sunlight breaking over the bouquet as they stand together', {
            focalPoint: { x: 62, y: 50 },
          }),
          photo('gallery-hands', 'An embrace, her veil falling behind her'),
          photo('gallery-window', 'Layla by the tall windows before the ceremony'),
          photo('gallery-lake', 'An embrace by the lake'),
          photo('gallery-rings', 'Wedding rings and joined hands'),
          photo('gallery-island', 'Silhouettes at sunset by the sea'),
        ],
      },
    },
    {
      type: 'schedule',
      data: {
        items: [
          { time: '18:30', title: 'Guest arrival', description: 'Welcome drinks in the garden' },
          { time: '19:30', title: 'Ceremony' },
          { time: '20:30', title: 'Dinner', description: 'Served in the grand hall' },
          { time: '22:00', title: 'First dance & celebration' },
        ],
      },
    },
    {
      type: 'rsvp',
      data: {
        message: 'We would be honoured by your presence.',
        deadline: '2027-05-01',
        action: {
          kind: 'whatsapp',
          phone: '+971501234567',
          message: 'Hello! We would love to attend.',
        },
      },
    },
    {
      type: 'closing',
      data: {
        message: 'We cannot wait to celebrate with you.',
        signature: 'With love, Layla & Omar',
      },
    },
  ],
};
