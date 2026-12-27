import type { GiftInterest } from '@everlune/invitation-core';

/** The words for what a couple loves, in the editor and for the AI that suggests gifts. */

export const GIFT_LABELS: Readonly<Record<GiftInterest, string>> = {
  practical: 'Practical',
  handmade: 'Handmade',
  personalised: 'Personalised',
  elegant: 'Elegant',
  experiences: 'Experiences',
  coffee: 'Coffee & tea',
  cooking: 'Cooking',
  reading: 'Books',
  music: 'Music',
  sport: 'Sport & fitness',
  travel: 'Travel',
  outdoors: 'Outdoors & camping',
  photography: 'Photography',
  gaming: 'Gaming',
  technology: 'Technology',
  art: 'Art',
  fashion: 'Fashion',
  jewellery: 'Jewellery',
  watches: 'Watches',
  perfume: 'Perfume & oud',
  'self-care': 'Self-care',
  kitchen: 'Kitchen',
  tableware: 'Tableware',
  bedding: 'Bedding & towels',
  decor: 'Home decor',
  appliances: 'Appliances',
  'smart-home': 'Smart home',
  plants: 'Plants & garden',
  hosting: 'Hosting friends',
};

const KINDS = ['practical', 'handmade', 'personalised', 'elegant', 'experiences'] as const;

/** What the editor offers for the bride and for the groom. */
export const PERSON_INTERESTS: readonly GiftInterest[] = [
  ...KINDS,
  'coffee',
  'cooking',
  'reading',
  'music',
  'sport',
  'travel',
  'outdoors',
  'photography',
  'gaming',
  'technology',
  'art',
  'fashion',
  'jewellery',
  'watches',
  'perfume',
  'self-care',
];

/** What the editor offers for the home they share. */
export const HOME_INTERESTS: readonly GiftInterest[] = [
  ...KINDS,
  'kitchen',
  'tableware',
  'bedding',
  'decor',
  'appliances',
  'smart-home',
  'plants',
  'hosting',
];
