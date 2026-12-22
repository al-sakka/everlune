import type { ImageAsset, InvitationInput, SectionInput } from '@everlune/invitation-core';
import images from './images.json' with { type: 'json' };
import { SHOWCASE_INVITATION } from './showcase';

/**
 * Sample invitations. They exercise the engine's edge cases (locales, long names, missing
 * optional content, image configurations) and double as preview content and benchmark input.
 * All content is fictional.
 */

export interface Sample {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly invitation: InvitationInput;
}

type ImageName = keyof typeof images;

const image = (name: ImageName, alt: string, extra: Partial<ImageAsset> = {}): ImageAsset => ({
  ...images[name],
  alt,
  ...extra,
});

const GALLERY_EN: ImageAsset[] = [
  image('gallery-01', 'Warm evening light over the garden'),
  image('gallery-02', 'Soft pink blossoms'),
  image('gallery-03', 'Olive leaves in the morning'),
  image('gallery-04', 'Dusk over the harbour'),
  image('gallery-05', 'Candles glowing at night'),
  image('gallery-06', 'Linen and ivory details'),
];

const GALLERY_AR: ImageAsset[] = [
  image('gallery-01', 'ضوء المساء الدافئ فوق الحديقة'),
  image('gallery-02', 'أزهار وردية ناعمة'),
  image('gallery-03', 'أوراق الزيتون في الصباح'),
  image('gallery-04', 'الغسق فوق الميناء'),
  image('gallery-05', 'شموع متوهجة في الليل'),
  image('gallery-06', 'تفاصيل من الكتان والعاج'),
];

const allSectionsEn = (heroImage?: ImageAsset): SectionInput[] => [
  {
    type: 'hero',
    data: { ...(heroImage ? { image: heroImage } : {}), tagline: 'Two hearts, one story' },
    options: { showDate: true, showVenue: true },
  },
  {
    type: 'couple',
    data: {
      intro: 'Together with their families, we joyfully invite you to celebrate our marriage.',
      partner1: {
        photo: image('portrait-partner-1', 'Portrait of Layla'),
        bio: 'Architect, early riser and keeper of the family recipes.',
      },
      partner2: {
        photo: image('portrait-partner-2', 'Portrait of Omar'),
        bio: 'Musician, terrible cook and the proud owner of too many books.',
      },
    },
  },
  {
    type: 'story',
    data: {
      paragraphs: [
        'We met on a rainy afternoon in a tiny bookshop in Beirut, both reaching for the last copy of the same novel.',
        'Seven years, three cities and one very patient cat later, we are ready to begin our next chapter — and we would love for you to be there.',
      ],
      milestones: [
        { label: '2019', title: 'First meeting', text: 'A shared love of the same book.' },
        { label: '2022', title: 'Moving to Dubai' },
        {
          label: '2026',
          title: 'The proposal',
          text: 'On the beach where we spent our first holiday.',
        },
      ],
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
  { type: 'gallery', data: { images: GALLERY_EN } },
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
];

const allSectionsAr = (heroImage?: ImageAsset): SectionInput[] => [
  {
    type: 'hero',
    data: { ...(heroImage ? { image: heroImage } : {}), tagline: 'قلبان وحكاية واحدة' },
    options: { showDate: true, showVenue: true },
  },
  {
    type: 'couple',
    data: {
      intro: 'بقلوب ملؤها الفرح، ندعوكم لمشاركتنا أجمل أيام العمر.',
      partner1: {
        photo: image('portrait-partner-1', 'صورة ليلى'),
        bio: 'مهندسة معمارية تعشق الصباح الباكر ووصفات العائلة.',
      },
      partner2: {
        photo: image('portrait-partner-2', 'صورة عمر'),
        bio: 'موسيقي وطاهٍ متواضع ومحب للكتب.',
      },
    },
  },
  {
    type: 'story',
    data: {
      paragraphs: [
        'التقينا في مساء ماطر داخل مكتبة صغيرة في بيروت، وكلانا يمد يده نحو النسخة الأخيرة من الرواية نفسها.',
        'بعد سبع سنوات وثلاث مدن، نستعد لبدء فصل جديد من حكايتنا، ويسعدنا أن تكونوا معنا.',
      ],
      milestones: [
        { label: '٢٠١٩', title: 'اللقاء الأول', text: 'حب مشترك للكتاب نفسه.' },
        { label: '٢٠٢٢', title: 'الانتقال إلى دبي' },
        { label: '٢٠٢٦', title: 'طلب الزواج', text: 'على الشاطئ حيث قضينا أول عطلة.' },
      ],
    },
  },
  { type: 'countdown' },
  {
    type: 'details',
    data: {
      dressCode: 'رسمي',
      notes: 'الحفل للكبار فقط.\nتتوفر خدمة صف السيارات عند المدخل الرئيسي.',
    },
  },
  {
    type: 'location',
    data: { directions: 'الدخول من بوابة الحديقة على شارع جميرا. المواقف على اليسار.' },
  },
  { type: 'gallery', data: { images: GALLERY_AR } },
  {
    type: 'schedule',
    data: {
      items: [
        { time: '18:30', title: 'استقبال الضيوف', description: 'مشروبات ترحيبية في الحديقة' },
        { time: '19:30', title: 'عقد القران' },
        { time: '20:30', title: 'العشاء', description: 'في القاعة الكبرى' },
        { time: '22:00', title: 'الرقصة الأولى والاحتفال' },
      ],
    },
  },
  {
    type: 'rsvp',
    data: {
      message: 'يشرفنا حضوركم.',
      deadline: '2027-05-01',
      action: { kind: 'phone', phone: '+971501234567' },
    },
  },
  { type: 'closing', data: { message: 'بانتظاركم لنحتفل معاً.', signature: 'مع الحب، ليلى وعمر' } },
];

const baseEvent = {
  date: '2027-06-12',
  startTime: '18:30',
  endTime: '23:30',
  timeZone: 'Asia/Dubai',
} as const;

export const SAMPLES: readonly Sample[] = [
  {
    id: 'en-classic',
    label: 'English — all sections',
    description: 'Every section enabled, hero image, couple portraits and a six-image gallery.',
    invitation: {
      schemaVersion: 1,
      id: 'layla-and-omar',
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
        ...baseEvent,
        venue: {
          name: 'The Pearl Garden',
          address: 'Jumeirah Beach Road\nDubai, United Arab Emirates',
          mapUrl: 'https://maps.example.com/?q=pearl-garden',
        },
      },
      sections: allSectionsEn(image('hero-night', 'Golden lights glowing at dusk')),
    },
  },
  {
    id: 'ar-classic',
    label: 'Arabic — all sections',
    description: 'Arabic (RTL) with every section, Arabic-Indic numerals and Arabic copy.',
    invitation: {
      schemaVersion: 1,
      id: 'layla-wa-omar',
      template: { id: 'luxury' },
      locale: 'ar',
      couple: {
        partner1: {
          fullName: 'ليلى حداد',
          displayName: 'ليلى',
          family: 'كريمة السيد والسيدة حداد',
        },
        partner2: { fullName: 'عمر خليل', displayName: 'عمر', family: 'نجل السيد والسيدة خليل' },
      },
      event: {
        ...baseEvent,
        venue: { name: 'حديقة اللؤلؤة', address: 'شارع جميرا\nدبي، الإمارات العربية المتحدة' },
      },
      sections: allSectionsAr(image('hero-night', 'أضواء ذهبية عند الغسق')),
    },
  },
  {
    id: 'en-minimal',
    label: 'English — required content only',
    description:
      'Only names, date and venue. No images, no optional sections: templates must degrade gracefully.',
    invitation: {
      schemaVersion: 1,
      id: 'sam-and-alex',
      template: { id: 'minimalist' },
      locale: 'en',
      couple: { partner1: { fullName: 'Sam Rivera' }, partner2: { fullName: 'Alex Chen' } },
      event: {
        date: '2027-09-04',
        startTime: '15:00',
        timeZone: 'Europe/Lisbon',
        venue: { name: 'Quinta do Sol', address: 'Sintra, Portugal' },
      },
    },
  },
  {
    id: 'en-long-names',
    label: 'English — long names',
    description: 'Very long names and venue to stress typography, wrapping and overflow.',
    invitation: {
      schemaVersion: 1,
      id: 'maximiliana-and-bartholomew',
      template: { id: 'minimalist' },
      locale: 'en',
      couple: {
        partner1: { fullName: 'Maximiliana Alexandrina Fitzgerald-Montgomery' },
        partner2: { fullName: 'Bartholomew Christopherson-Vanderbilt III' },
      },
      event: {
        date: '2027-10-16',
        startTime: '16:00',
        endTime: '01:00',
        timeZone: 'America/New_York',
        venue: {
          name: 'The Grand Conservatory and Botanical Gardens of Westchester County',
          address:
            '1200 Old Mill Pond Road, Hudson Valley Historic District\nTarrytown, New York 10591',
        },
      },
      sections: [
        { type: 'hero', options: { showVenue: true } },
        { type: 'countdown', options: { showSeconds: true } },
        { type: 'details', data: { dressCode: 'Cocktail attire with a touch of autumn colour' } },
        { type: 'location' },
        {
          type: 'rsvp',
          data: {
            deadline: '2027-09-15',
            action: { kind: 'link', url: 'https://forms.example.com/rsvp/max-and-bart' },
          },
        },
      ],
    },
  },
  {
    id: 'ar-long-names',
    label: 'Arabic — long names, Latin numerals',
    description: 'Long Arabic names with family lines, Latin digits and no images.',
    invitation: {
      schemaVersion: 1,
      id: 'abdulrahman-wa-nour',
      template: { id: 'floral' },
      locale: 'ar',
      couple: {
        partner1: {
          fullName: 'عبد الرحمن بن محمد بن عبد الله الهاشمي',
          displayName: 'عبد الرحمن',
          family: 'نجل الشيخ محمد بن عبد الله الهاشمي',
        },
        partner2: {
          fullName: 'نور الهدى بنت عبد العزيز بن سلطان الأنصاري',
          displayName: 'نور الهدى',
          family: 'كريمة الشيخ عبد العزيز بن سلطان الأنصاري',
        },
      },
      event: {
        date: '2027-11-20',
        startTime: '20:00',
        endTime: '02:00',
        timeZone: 'Asia/Riyadh',
        venue: {
          name: 'قاعة الأمير سلطان الكبرى للاحتفالات والمناسبات',
          address: 'طريق الملك فهد، حي العليا\nالرياض، المملكة العربية السعودية',
        },
      },
      sections: [
        { type: 'hero', options: { showVenue: true } },
        { type: 'countdown' },
        { type: 'details', data: { notes: 'نرجو عدم اصطحاب الأطفال.' } },
        { type: 'location' },
        {
          type: 'rsvp',
          data: { deadline: '2027-11-01', action: { kind: 'email', email: 'rsvp@example.com' } },
        },
        { type: 'closing', data: { message: 'وجعلنا من الماء كل شيء حي.' } },
      ],
      settings: { numerals: 'latin' },
    },
  },
  {
    id: 'en-gallery',
    label: 'English — gallery heavy',
    description: 'Portrait hero, couple portraits and eight mixed-aspect-ratio gallery images.',
    invitation: {
      schemaVersion: 1,
      id: 'mia-and-noah',
      template: { id: 'floral' },
      locale: 'en',
      couple: {
        partner1: { fullName: 'Mia Laurent', displayName: 'Mia' },
        partner2: { fullName: 'Noah Bennett', displayName: 'Noah' },
      },
      event: {
        date: '2027-05-22',
        startTime: '16:30',
        endTime: '22:00',
        timeZone: 'Europe/Paris',
        venue: { name: 'Château des Fleurs', address: 'Route des Vignes\nProvence, France' },
      },
      sections: [
        {
          type: 'hero',
          data: {
            image: image('hero-blush-portrait', 'Soft blush petals', {
              focalPoint: { x: 50, y: 35 },
            }),
            tagline: 'Forever starts in spring',
          },
        },
        {
          type: 'couple',
          data: {
            partner1: { photo: image('portrait-partner-1', 'Portrait of Mia') },
            partner2: { photo: image('portrait-partner-2', 'Portrait of Noah') },
          },
        },
        { type: 'countdown' },
        { type: 'details' },
        {
          type: 'gallery',
          data: {
            title: 'Our favourite moments',
            images: [
              ...GALLERY_EN,
              image('gallery-07', 'Rose petals'),
              image('gallery-08', 'Champagne at sunset'),
            ],
          },
        },
        {
          type: 'rsvp',
          data: { action: { kind: 'link', url: 'https://forms.example.com/rsvp/mia-noah' } },
        },
      ],
      theme: { preset: 'lavender' },
    },
  },
  {
    id: 'en-mixed-direction',
    label: 'English — Arabic names (mixed direction)',
    description:
      'English invitation with Arabic names and venue, exercising bidirectional isolation.',
    invitation: {
      schemaVersion: 1,
      id: 'yasmin-and-daniel',
      template: { id: 'minimalist' },
      locale: 'en',
      couple: {
        partner1: { fullName: 'ياسمين العلي', displayName: 'ياسمين' },
        partner2: { fullName: 'Daniel Moreau', displayName: 'Daniel' },
      },
      event: {
        date: '2027-04-10',
        startTime: '19:00',
        timeZone: 'Asia/Amman',
        venue: {
          name: 'بيت الياسمين — Jasmine House',
          address: 'Rainbow Street, Jabal Amman\nAmman, Jordan',
        },
      },
      sections: [
        { type: 'hero', data: { image: image('hero-champagne', 'Warm champagne light') } },
        { type: 'details' },
        { type: 'location' },
        { type: 'rsvp', data: { action: { kind: 'email', email: 'yasmin.daniel@example.com' } } },
      ],
      theme: { tokens: { colors: { accent: '#7a5c3e' } } },
    },
  },
  {
    id: 'ar-no-images',
    label: 'Arabic — no images',
    description: 'Arabic invitation without any images: text-only layouts in RTL.',
    invitation: {
      schemaVersion: 1,
      id: 'sara-wa-karim',
      template: { id: 'minimalist' },
      locale: 'ar',
      couple: { partner1: { fullName: 'سارة منصور' }, partner2: { fullName: 'كريم يوسف' } },
      event: {
        date: '2027-08-14',
        startTime: '19:30',
        endTime: '23:00',
        timeZone: 'Africa/Cairo',
        venue: { name: 'فندق النيل', address: 'كورنيش النيل، القاهرة، مصر' },
      },
      sections: [
        { type: 'hero' },
        { type: 'story', data: { paragraphs: ['من صداقة الطفولة إلى رفقة العمر.'] } },
        { type: 'countdown' },
        { type: 'details' },
        {
          type: 'schedule',
          data: {
            items: [
              { time: '19:30', title: 'الاستقبال' },
              { time: '20:30', title: 'الزفة' },
              { time: '21:30', title: 'العشاء' },
            ],
          },
        },
        { type: 'rsvp', data: { action: { kind: 'whatsapp', phone: '+201001234567' } } },
      ],
    },
  },
  {
    id: 'en-showcase',
    label: 'English — homepage showcase',
    description:
      'Real photography: a story timeline that opens with childhood photos and ends in wedding clothes.',
    invitation: SHOWCASE_INVITATION,
  },
];

export const getSample = (id: string): Sample | undefined =>
  SAMPLES.find((sample) => sample.id === id);

/** Look up a sample by the invitation id (the public URL slug). */
export const getSampleByInvitationId = (invitationId: string): Sample | undefined =>
  SAMPLES.find((sample) => sample.invitation.id === invitationId);
