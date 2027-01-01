/** The editor's steps, in order. Fields belong to a step by their top-level draft key. */
export const STEPS = [
  {
    id: 'couple',
    title: { en: 'The couple', ar: 'العروسان' },
    short: { en: 'Couple', ar: 'العروسان' },
    description: {
      en: 'Choose the language your guests will read and the names they’ll see.',
      ar: 'اختر لغة الدعوة واكتب الاسمين كما تودّان أن يراهما الضيوف.',
    },
    owns: ['language', 'bride', 'groom'],
  },
  {
    id: 'day',
    title: { en: 'The day', ar: 'اليوم' },
    short: { en: 'Day', ar: 'اليوم' },
    description: {
      en: 'When and where you celebrate. Guests get a countdown and a calendar invite.',
      ar: 'حدّدا موعد الاحتفال ومكانه. سيرى الضيوف العدّ التنازلي ويمكنهم إضافة الموعد إلى تقويمهم.',
    },
    owns: ['event'],
  },
  {
    id: 'photos',
    title: { en: 'Photos', ar: 'الصور' },
    short: { en: 'Photos', ar: 'الصور' },
    description: {
      en: 'A photo of you two to open the invitation, and a portrait of each of you.',
      ar: 'صورة تجمعكما في افتتاح الدعوة، وصورة لكلّ منكما.',
    },
    owns: ['hero', 'couple'],
  },
  {
    id: 'story',
    title: { en: 'Your story', ar: 'حكايتكما' },
    short: { en: 'Story', ar: 'الحكاية' },
    description: {
      en: 'Share how you met and the moments you still remember.',
      ar: 'احكيا كيف التقيتما، وشاركا اللحظات التي ما زالت حاضرة في ذاكرتكما.',
    },
    owns: ['story', 'childhood'],
  },
  {
    id: 'details',
    title: { en: 'Details', ar: 'التفاصيل' },
    short: { en: 'Details', ar: 'التفاصيل' },
    description: {
      en: 'Dress code, the programme, directions and a gallery of your favourite photos.',
      ar: 'الزي المقترح وبرنامج الحفل وإرشادات الوصول وألبوم صوركما المفضّلة.',
    },
    owns: ['details', 'schedule', 'location', 'gallery'],
  },
  {
    id: 'rsvp',
    title: { en: 'RSVP & farewell', ar: 'تأكيد الحضور والختام' },
    short: { en: 'RSVP', ar: 'الحضور' },
    description: {
      en: 'How guests reply, and the words they read last.',
      ar: 'اختارا طريقة الرد واكتبا كلمة تودّان أن تختما بها دعوتكما.',
    },
    owns: ['rsvp', 'closing', 'countdown', 'credit'],
  },
  {
    id: 'gifts',
    title: { en: 'Gift ideas', ar: 'أفكار الهدايا' },
    short: { en: 'Gifts', ar: 'الهدايا' },
    description: {
      en: 'Tell us what you love, and AI helps your guests choose a gift you will enjoy.',
      ar: 'أخبرانا بما تحبّانه لنقترح على ضيوفكما، بمساعدة الذكاء الاصطناعي، هدايا تناسب ذوقكما.',
    },
    owns: ['gifts'],
  },
  {
    id: 'look',
    title: { en: 'The look', ar: 'التصميم' },
    short: { en: 'Look', ar: 'التصميم' },
    description: {
      en: 'Choose the design of your invitation, in light or dark.',
      ar: 'اختارا التصميم الذي تحبّانه بمظهر فاتح أو داكن.',
    },
    owns: ['template', 'mood'],
  },
  {
    id: 'review',
    title: { en: 'Review & publish', ar: 'المراجعة والنشر' },
    short: { en: 'Publish', ar: 'النشر' },
    description: {
      en: 'Check everything, choose your link and share it with your guests.',
      ar: 'راجع التفاصيل واختر الرابط ثم أرسل الدعوة إلى ضيوفك.',
    },
    owns: ['promotion'],
  },
] as const;

export type StepId = (typeof STEPS)[number]['id'];

export const stepOfField = (field: string): StepId => {
  const head = field.split('.')[0] ?? '';
  return STEPS.find((step) => (step.owns as readonly string[]).includes(head))?.id ?? 'review';
};
