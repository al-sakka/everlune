import type { ImageAsset, InvitationInput, SectionInput } from '@everlune/invitation-core';
import images from './images.json' with { type: 'json' };
import { SHOWCASE_INVITATION, SHOWCASE_INVITATION_AR } from './showcase';

/**
 * Sample invitations. They exercise the engine's edge cases (locales, long names, missing
 * optional content, image configurations) and double as preview content and benchmark input.
 * All content is fictional.
 */

export interface Sample {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  readonly labelAr: string;
  readonly descriptionAr: string;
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
    data: { ...(heroImage ? { image: heroImage } : {}), tagline: 'It started in a bookshop' },
    options: { showDate: true, showVenue: true },
  },
  {
    type: 'couple',
    data: {
      intro:
        'Our families are joining us for a day we’ve dreamed of sharing with you. Come celebrate our wedding with us.',
      partner1: {
        photo: image('portrait-partner-1', 'Portrait of Layla'),
        bio: 'Architect, first one up and the person everyone calls for the family recipes.',
      },
      partner2: {
        photo: image('portrait-partner-2', 'Portrait of Omar'),
        bio: 'Musician. Better with a guitar than a frying pan. Always room for one more book.',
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
        { label: '2019', title: 'First meeting', text: 'We both reached for the last copy.' },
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
      message: 'Will you be there? We’d love to save you a seat.',
      deadline: '2027-05-01',
      action: { kind: 'form', maxGuests: 4 },
    },
  },
  {
    type: 'closing',
    data: {
      message: 'Save us a dance. We can’t wait to see you!',
      signature: 'With love, Layla & Omar',
    },
  },
];

const allSectionsAr = (heroImage?: ImageAsset): SectionInput[] => [
  {
    type: 'hero',
    data: { ...(heroImage ? { image: heroImage } : {}), tagline: 'بدأت حكايتنا في مكتبة' },
    options: { showDate: true, showVenue: true },
  },
  {
    type: 'couple',
    data: {
      intro: 'يسعدنا مع عائلتينا أن ندعوكم لمشاركتنا فرحة العمر.',
      partner1: {
        photo: image('portrait-partner-1', 'صورة ليلى'),
        bio: 'مهندسة معمارية تحبّ الصباح الباكر ووصفات العائلة.',
      },
      partner2: {
        photo: image('portrait-partner-2', 'صورة عمر'),
        bio: 'موسيقي يحبّ الكتب ويتعلّم فنون الطبخ.',
      },
    },
  },
  {
    type: 'story',
    data: {
      paragraphs: [
        'التقينا في مكتبة صغيرة في بيروت في يوم ماطر. ومددنا أيدينا في اللحظة نفسها إلى آخر نسخة من الرواية التي أحببناها.',
        'مرّت سبع سنوات وعشنا في ثلاث مدن. واليوم نستعدّ لزفافنا، ويسعدنا أن تشاركونا هذا اليوم.',
      ],
      milestones: [
        { label: '٢٠١٩', title: 'لقاؤنا الأول', text: 'رواية واحدة جمعت بيننا.' },
        { label: '٢٠٢٢', title: 'انتقلنا إلى دبي' },
        { label: '٢٠٢٦', title: 'طلب الزواج', text: 'على الشاطئ الذي قضينا عليه أول عطلة معًا.' },
      ],
    },
  },
  { type: 'countdown' },
  {
    type: 'details',
    data: {
      dressCode: 'رسمي',
      notes: 'الحفل للكبار فقط.\nتتوفّر خدمة صفّ السيارات عند المدخل الرئيسي.',
    },
  },
  {
    type: 'location',
    data: { directions: 'ادخلوا من بوابة الحديقة في شارع جميرا. موقف السيارات على اليسار.' },
  },
  { type: 'gallery', data: { images: GALLERY_AR } },
  {
    type: 'schedule',
    data: {
      items: [
        {
          time: '18:30',
          title: 'استقبال الضيوف',
          description: 'مشروبات ترحيبية في الحديقة',
        },
        { time: '19:30', title: 'عقد القران' },
        { time: '20:30', title: 'العشاء', description: 'في القاعة الكبرى' },
        { time: '22:00', title: 'الرقصة الأولى والاحتفال' },
      ],
    },
  },
  {
    type: 'rsvp',
    data: {
      message: 'هل ستشاركوننا يومنا؟ حضوركم يسعدنا.',
      deadline: '2027-05-01',
      action: { kind: 'form', maxGuests: 4 },
    },
  },
  {
    type: 'closing',
    data: { message: 'نتطلّع إلى لقائكم والاحتفال معكم.', signature: 'مع الحب، ليلى وعمر' },
  },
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
    label: 'The full invitation in English',
    description:
      'Follow the couple’s story, meet them in photos and explore the six-photo gallery.',
    labelAr: 'دعوة كاملة بالإنجليزية',
    descriptionAr: 'تعرّفوا على العروسين من خلال حكايتهما وألبوم يضمّ ست صور.',
    invitation: {
      schemaVersion: 1,
      id: 'layla-and-omar',
      template: { id: 'floral' },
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
    label: 'The full invitation in Arabic',
    description:
      'Explore the wedding story, photos and details in Arabic, with Arabic-Indic numerals.',
    labelAr: 'دعوة كاملة بالعربية',
    descriptionAr: 'استعرضوا الحكاية والصور وتفاصيل الزفاف بالعربية، مع أرقام مكتوبة بصيغة ٠١٢٣.',
    invitation: {
      schemaVersion: 1,
      id: 'layla-wa-omar',
      template: { id: 'floral' },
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
    label: 'Just the essentials · English',
    description: 'A simple invitation with the couple’s names, the date and the venue.',
    labelAr: 'التفاصيل الأساسية · الإنجليزية',
    descriptionAr: 'دعوة بسيطة تضمّ اسمي العروسين وتاريخ الزفاف ومكانه.',
    invitation: {
      schemaVersion: 1,
      id: 'sam-and-alex',
      template: { id: 'floral' },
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
    label: 'Full family names · English',
    description: 'See how full names and a long venue name appear on an invitation.',
    labelAr: 'الأسماء الكاملة · الإنجليزية',
    descriptionAr: 'شاهدوا كيف تظهر الأسماء الكاملة واسم القاعة الطويل على الدعوة.',
    invitation: {
      schemaVersion: 1,
      id: 'maximiliana-and-bartholomew',
      template: { id: 'floral' },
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
    label: 'Full family names · Arabic',
    description: 'An invitation with family names, numbers written as 0123 and no photos.',
    labelAr: 'الأسماء الكاملة · العربية',
    descriptionAr: 'دعوة بلا صور تعرض أسماء العائلات وتستخدم الأرقام بصيغة 0123.',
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
        { type: 'details', data: { notes: 'الحفل للكبار فقط. شكرًا لتفهّمكم.' } },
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
    label: 'A wedding in pictures · English',
    description: 'Meet the couple in portraits, then browse eight photos from their gallery.',
    labelAr: 'الزفاف بالصور · الإنجليزية',
    descriptionAr: 'تعرّفوا على العروسين واكتشفوا الصور الثماني التي اختاراها للألبوم.',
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
    label: 'Two languages, one invitation',
    description: 'An English invitation with Arabic names and a bilingual venue name.',
    labelAr: 'لغتان في دعوة واحدة',
    descriptionAr: 'دعوة بالإنجليزية تضمّ أسماءً بالعربية واسم المكان باللغتين.',
    invitation: {
      schemaVersion: 1,
      id: 'yasmin-and-daniel',
      template: { id: 'floral' },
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
    label: 'In their own words · Arabic',
    description: 'An Arabic invitation that tells the couple’s story entirely in words.',
    labelAr: 'الحكاية بكلماتهما · العربية',
    descriptionAr: 'دعوة بالعربية يروي فيها العروسان حكايتهما بالكلمات وحدها.',
    invitation: {
      schemaVersion: 1,
      id: 'sara-wa-karim',
      template: { id: 'floral' },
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
        {
          type: 'story',
          data: { paragraphs: ['بدأت حكايتنا بصداقة في الطفولة، واليوم نبدأ حياةً معًا.'] },
        },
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
    label: 'Layla and Omar · English',
    description:
      'From childhood photos to the wedding day, follow the story featured on our homepage.',
    labelAr: 'ليلى وعمر · الإنجليزية',
    descriptionAr: 'اكتشفوا حكاية ليلى وعمر من الصفحة الرئيسية، من صور الطفولة حتى يوم الزفاف.',
    invitation: SHOWCASE_INVITATION,
  },
  {
    id: 'ar-showcase',
    label: 'Layla and Omar · Arabic',
    description: 'Open the Arabic edition of Layla and Omar’s invitation from our homepage.',
    labelAr: 'ليلى وعمر · العربية',
    descriptionAr: 'استعرضوا النسخة العربية من دعوة ليلى وعمر التي تظهر في الصفحة الرئيسية.',
    invitation: SHOWCASE_INVITATION_AR,
  },
];

export const getSample = (id: string): Sample | undefined =>
  SAMPLES.find((sample) => sample.id === id);
