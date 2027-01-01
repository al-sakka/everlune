import type { GiftInterest } from '@everlune/invitation-core';
import type { Words } from './language';

/** The words for what a couple loves, in the editor and for the AI that suggests gifts. */

export const GIFT_LABELS: Readonly<Record<GiftInterest, Words>> = {
  practical: { en: 'Practical', ar: 'عملية' },
  handmade: { en: 'Handmade', ar: 'مصنوعة يدويًا' },
  personalised: { en: 'Personalised', ar: 'بلمسة شخصية' },
  elegant: { en: 'Elegant', ar: 'أنيقة' },
  experiences: { en: 'Experiences', ar: 'تجارب' },
  coffee: { en: 'Coffee & tea', ar: 'القهوة والشاي' },
  cooking: { en: 'Cooking', ar: 'الطبخ' },
  reading: { en: 'Books', ar: 'الكتب' },
  music: { en: 'Music', ar: 'الموسيقى' },
  sport: { en: 'Sport & fitness', ar: 'الرياضة واللياقة' },
  travel: { en: 'Travel', ar: 'السفر' },
  outdoors: { en: 'Outdoors & camping', ar: 'الرحلات والتخييم' },
  photography: { en: 'Photography', ar: 'التصوير' },
  gaming: { en: 'Gaming', ar: 'ألعاب الفيديو' },
  technology: { en: 'Technology', ar: 'التقنية' },
  art: { en: 'Art', ar: 'الفن' },
  fashion: { en: 'Fashion', ar: 'الأزياء' },
  jewellery: { en: 'Jewellery', ar: 'المجوهرات' },
  watches: { en: 'Watches', ar: 'الساعات' },
  perfume: { en: 'Perfume & oud', ar: 'العطور والعود' },
  'self-care': { en: 'Self-care', ar: 'العناية الشخصية' },
  kitchen: { en: 'Kitchen', ar: 'المطبخ' },
  tableware: { en: 'Tableware', ar: 'أدوات المائدة' },
  bedding: { en: 'Bedding & towels', ar: 'المفارش والمناشف' },
  decor: { en: 'Home decor', ar: 'ديكور المنزل' },
  appliances: { en: 'Appliances', ar: 'الأجهزة المنزلية' },
  'smart-home': { en: 'Smart home', ar: 'المنزل الذكي' },
  plants: { en: 'Plants & garden', ar: 'النباتات والحديقة' },
  hosting: { en: 'Hosting friends', ar: 'استقبال الأصدقاء' },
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
