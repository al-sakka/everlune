import type { ImageAsset, InvitationInput } from '@everlune/invitation-core';
import images from './showcase-images.json' with { type: 'json' };

/**
 * The homepage showcase: a fictional couple whose story opens with childhood photos and ends
 * in wedding clothes, the flow the product will generate from customers' own photos.
 * Photos are CC0 (StockSnap) or Unsplash-licensed; see docs/PHOTO_CREDITS.md.
 */

/** The example couple's photos, by name. */
export const SHOWCASE_IMAGES = images;

type ShowcaseImage = keyof typeof images;

const photo = (name: ShowcaseImage, alt: string, extra: Partial<ImageAsset> = {}): ImageAsset => ({
  ...images[name],
  alt,
  ...extra,
});

export const SHOWCASE_INVITATION: InvitationInput = {
  schemaVersion: 1,
  id: 'layla-and-omar-story',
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
        tagline: 'It started in a bookshop',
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
          'We grew up a few streets apart. Looking at these photos now, we wonder how often we must have passed each other.',
          'Years later, we ducked into the same bookshop to escape the rain. There was one copy of the book we both wanted. Sharing it turned out to be a very good idea.',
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
          { label: '2019', title: 'First meeting', text: 'We both reached for the last copy.' },
          {
            label: '2026',
            title: 'The proposal',
            text: 'On the beach where we spent our first holiday.',
          },
          {
            label: '2027',
            title: 'Forever',
            text: 'This time, you’re part of the story too.',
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
        intro:
          'Our families are joining us for a day we’ve dreamed of sharing with you. Come celebrate our wedding with us.',
        partner1: {
          photo: photo('bride', 'Layla beneath a cloud of tulle veil', {
            focalPoint: { x: 57, y: 55 },
          }),
          bio: 'Architect, first one up and the person everyone calls for the family recipes.',
        },
        partner2: {
          photo: photo('groom', 'Omar smiling in a green suit with a blush boutonnière', {
            focalPoint: { x: 50, y: 0 },
          }),
          bio: 'Musician. Better with a guitar than a frying pan. Always room for one more book.',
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
  ],
};

/** The same couple and photos, for the site in Arabic. Written in Arabic, not translated word by word. */
export const SHOWCASE_INVITATION_AR: InvitationInput = {
  ...SHOWCASE_INVITATION,
  id: 'layla-wa-omar-story',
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
    ...SHOWCASE_INVITATION.event,
    venue: {
      name: 'حديقة اللؤلؤة',
      address: 'شارع شاطئ جميرا\nدبي، الإمارات العربية المتحدة',
      mapUrl: 'https://maps.example.com/?q=pearl-garden',
    },
  },
  sections: [
    {
      type: 'hero',
      data: {
        image: photo(
          'hero',
          'ليلى وعمر يقفان ظهرًا لظهر ويرتديان نظّارتين شمسيتين كُتبت عليهما كلمتا «العروس» و«العريس»',
          {
            focalPoint: { x: 50, y: 35 },
          },
        ),
        tagline: 'بدأت حكايتنا في مكتبة',
      },
      options: { showDate: true, showVenue: true },
    },
    {
      type: 'story',
      data: {
        title: 'حكايتنا',
        childhood: photo(
          'childhood-together',
          'ليلى وعمر طفلان يجلسان جنبًا إلى جنب على مقعد في الحديقة',
        ),
        paragraphs: [
          'كبرنا في الحيّ نفسه، ولم تفصل بين بيتينا سوى بضعة شوارع. كلما نظرنا إلى هذه الصور تساءلنا كم مرة مرّ أحدنا قرب الآخر دون أن ينتبه.',
          'بعد سنوات، لجأنا إلى المكتبة نفسها هربًا من المطر. لم تبقَ سوى نسخة واحدة من رواية أردنا قراءتها معًا. اتفقنا على أن نتبادلها، وكان ذلك أول لقاءاتنا.',
        ],
        milestones: [
          {
            label: '١٩٩٦',
            title: 'ليلى الصغيرة',
            text: 'منذ طفولتها، تحبّ أن تدور بفستانها المفضّل.',
            photo: photo('childhood-her', 'ليلى في طفولتها ترتدي فستانًا منقّطًا', {
              focalPoint: { x: 50, y: 45 },
            }),
          },
          {
            label: '١٩٩٧',
            title: 'عمر الصغير',
            text: 'كان اللعب بين أوراق الشجر أكثر ما يُسعده.',
            photo: photo('childhood-him', 'عمر في طفولته يلعب بين أوراق الخريف', {
              focalPoint: { x: 50, y: 50 },
            }),
          },
          {
            label: '٢٠١٩',
            title: 'لقاؤنا الأول',
            text: 'مددنا أيدينا في اللحظة نفسها إلى النسخة الأخيرة.',
          },
          {
            label: '٢٠٢٦',
            title: 'يوم الخطوبة',
            text: 'على الشاطئ نفسه الذي قضينا عليه أول عطلة معًا.',
          },
          {
            label: '٢٠٢٧',
            title: 'يوم زفافنا',
            text: 'وهذه المرة، أنتم أيضًا جزء من الحكاية.',
            photo: photo('couple-sunset', 'ليلى وعمر بملابس الزفاف عند الغروب', {
              focalPoint: { x: 70, y: 55 },
            }),
          },
        ],
      },
    },
    {
      type: 'couple',
      data: {
        intro: 'يسعدنا مع عائلتينا أن ندعوكم إلى زفافنا. بحضوركم تكتمل فرحتنا.',
        partner1: {
          photo: photo('bride', 'طرحة من التول تحيط بوجه ليلى', { focalPoint: { x: 57, y: 55 } }),
          bio: 'مهندسة معمارية تستيقظ قبل الجميع، وإليها تلجأ العائلة بحثًا عن وصفة لذيذة.',
        },
        partner2: {
          photo: photo('groom', 'عمر يضحك مرتديًا بدلة خضراء تزيّنها زهرة وردية', {
            focalPoint: { x: 50, y: 0 },
          }),
          bio: 'موسيقي يُجيد العزف أكثر من الطبخ، ويجد دائمًا مكانًا لكتاب جديد.',
        },
      },
    },
    { type: 'countdown' },
    {
      type: 'details',
      data: {
        dressCode: 'ملابس سهرة رسمية',
        notes: 'الحفل للكبار فقط. شكرًا لتفهّمكم.\nتتوفّر خدمة صفّ السيارات عند المدخل الرئيسي.',
      },
    },
    {
      type: 'location',
      data: {
        directions: 'ادخلوا من بوابة الحديقة في شارع شاطئ جميرا. ستجدون موقف السيارات على اليسار.',
      },
    },
    {
      type: 'gallery',
      data: {
        title: 'لحظات',
        images: [
          photo('gallery-veil', 'ضوء الشمس على باقة الزهور بين ليلى وعمر', {
            focalPoint: { x: 62, y: 50 },
          }),
          photo('gallery-hands', 'ليلى وعمر يتعانقان وطرحة ليلى تنسدل خلفها'),
          photo('gallery-window', 'ليلى قرب النوافذ العالية قبل الحفل'),
          photo('gallery-lake', 'ليلى وعمر يتعانقان على ضفاف البحيرة'),
          photo('gallery-rings', 'خاتما الزفاف في يدَي العروسين المتشابكتين'),
          photo('gallery-island', 'ظلّ ليلى وعمر على البحر عند الغروب'),
        ],
      },
    },
    {
      type: 'schedule',
      data: {
        items: [
          {
            time: '18:30',
            title: 'استقبال الضيوف',
            description: 'مشروبات ترحيبية في الحديقة',
          },
          { time: '19:30', title: 'المراسم' },
          { time: '20:30', title: 'العشاء', description: 'في القاعة الكبرى' },
          { time: '22:00', title: 'الرقصة الأولى والاحتفال' },
        ],
      },
    },
    {
      type: 'rsvp',
      data: {
        message: 'هل ستشاركوننا يومنا؟ يسعدنا أن نحجز لكم مكانًا بيننا.',
        deadline: '2027-05-01',
        action: { kind: 'form', maxGuests: 4 },
      },
    },
    {
      type: 'closing',
      data: {
        message: 'نتطلّع إلى لقائكم والرقص معكم يوم الزفاف!',
        signature: 'بكل الحب، ليلى وعمر',
      },
    },
  ],
};
