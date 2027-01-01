import { CONTACT } from '../contact';
import {
  type Both,
  DEFAULT_LANGUAGE,
  directionOf,
  type Language,
  localHref,
  type Words,
} from '../language';
import { PRICE } from '../pricing';
import {
  createHref,
  type Look,
  showcaseHref,
  type ShowcaseTemplateId,
  type TemplateId,
  TEMPLATES,
  templateInfo,
} from '../showcase-templates';
import type { Email } from './email';

/**
 * The welcome email, made as an invitation: it opens on the sealed design they last chose, and
 * then says what Everlune does. It claims only what the homepage does.
 *
 * Written for email apps rather than browsers: tables for layout, every style inline, no fonts to
 * load and nothing that needs its pictures to be understood. Gmail cuts an email off at 102 KB.
 */

/** Where links and pictures point, wherever it is sent from: an inbox cannot reach localhost. */
const SITE = 'https://everlune.me';
/** Drawn by scripts/make-welcome-images.mjs, in each language. */
const PICTURES: Words = { en: `${SITE}/email/v1`, ar: `${SITE}/email/v1-ar` };

const INK = '#2b1424';
const MUTED = '#5a4654';
const PLUM = '#7a1f47';
const NIGHT = '#2a1022';
const NIGHT_TEXT = '#e3d3dc';
const GOLD = '#e6cfa6';
const BRONZE = '#7d5d2f';
const LINE = '#eadfe6';
const MIST = '#f3ecf1';
const SERIF = "Marcellus,'Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif";
const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

/** What shows on each design's sealed opening, for those who see no pictures. */
const SEALED: Readonly<Record<TemplateId, Words>> = {
  floral: { en: 'a wax-sealed envelope', ar: 'ظرف مختوم بالشمع' },
  celestial: { en: 'a moon inside an astrolabe', ar: 'قمر داخل أسطرلاب' },
  deco: { en: 'golden lift doors', ar: 'بابا مصعد ذهبيان' },
  andalus: { en: 'carved palace doors', ar: 'أبواب قصر منقوشة' },
  pearl: { en: 'a scallop shell', ar: 'صدفة محار' },
  voyage: { en: 'a boarding pass', ar: 'بطاقة صعود إلى الطائرة' },
  dunes: { en: 'the drapes of a desert tent', ar: 'ستائر خيمة في الصحراء' },
};

const escape = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** The first name, as a letter would begin; undefined when there is none to use. */
export const greetingName = (name: string | null): string | undefined => {
  const clean = (name ?? '')
    .replace(/(?![\s\u200c\u200d])\p{C}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  // Arabic first names can be two words (عبد الله): the whole name is never wrong.
  const first = /\p{Script=Arabic}/u.test(clean) ? clean : (clean.split(' ')[0] ?? '');
  return first.length > 0 && first.length <= 40 && /\p{L}/u.test(first) && !/[@/:]/.test(first)
    ? first
    : undefined;
};

type Item = readonly [string, string];

const MOMENTS: Both<readonly Item[]> = {
  en: [
    ['They open it', 'A seal breaks, a shell opens or palace doors part, and the music begins.'],
    [
      'They live your story',
      'They scroll through how you met and your favourite photos, from childhood to the wedding day.',
    ],
    [
      'They know where to be',
      'A countdown, the day’s schedule, a map to the venue and the date for their calendar.',
    ],
    [
      'They say yes',
      'They reply in a few taps, with no app and no account. You watch your guest list fill up.',
    ],
  ],
  ar: [
    ['يفتحونها', 'يُكسر ختم، أو تنفتح صدفة، أو تنفرج أبواب قصر، وتبدأ الموسيقى.'],
    ['يعيشون حكايتكما', 'يمرّون بقصة لقائكما وأجمل صوركما، من الطفولة إلى يوم الزفاف.'],
    ['يعرفون الموعد والمكان', 'عد تنازلي، وبرنامج الحفل، وخريطة للمكان، والموعد في تقويمهم.'],
    ['يقولون نعم', 'يردّون بلمسات قليلة، بلا تطبيق ولا حساب. وترى قائمة ضيوفك تمتلئ.'],
  ],
};

const INCLUDED: Both<readonly Item[]> = {
  en: [
    [
      'The two of you, as children',
      'Add a childhood photo each, and AI paints one portrait of you side by side.',
    ],
    ['Your guest list', 'Who is coming, how many and their notes. Search it or download it.'],
    ['Gift ideas', 'Tell us what you love, and guests who ask get ideas to suit you.'],
    [
      'Plans can change',
      'New time, new venue? Edit it until the wedding day. The link you sent stays the same.',
    ],
    ['Every phone welcome', 'New or old, your guests see the whole story.'],
    ['Yours to sign', 'Draw your signature, and it goes on every personal invitation.'],
  ],
  ar: [
    [
      'أنتما طفلان معًا',
      'أضف صورة من طفولة كل منكما، ويرسم الذكاء الاصطناعي صورة تجمعكما جنبًا إلى جنب.',
    ],
    ['قائمة ضيوفك', 'من سيحضر، والعدد، ورسائلهم. ابحث فيها أو نزّلها.'],
    ['أفكار هدايا', 'أخبرنا بما تحبان، ومن يسأل من الضيوف يجد أفكارًا تناسبكما.'],
    ['الخطط قد تتغير', 'موعد أو مكان جديد؟ عدّل الدعوة حتى يوم الزفاف، والرابط يبقى كما هو.'],
    ['على كل هاتف', 'حديثًا كان أو قديمًا، يرى ضيوفك الحكاية كاملة.'],
    ['بتوقيعكما', 'ارسم توقيعك، فيظهر على كل دعوة شخصية.'],
  ],
};

/** Everything else the email says. */
const COPY = {
  en: {
    subject: (name?: string) => (name ? `${name}, you are invited` : 'You are invited'),
    preview: 'One tap to open it. This is how your guests will feel.',
    dear: (name: string) => `Dear ${name},`,
    welcome: 'Welcome to Everlune.',
    open: 'Open my invitations',
    create: 'Create our invitation',
    heroAlt: (sealed: string) => `You are invited. Tap to open: ${sealed}.`,
    arriving:
      'This is what your guests will feel when your invitation reaches them: something sealed, made for the two of you, and waiting for one tap.',
    imagine:
      'Imagine this reaching everyone you love: something sealed, made for the two of you, and waiting for one tap.',
    film: 'Behind the seal is your love story, told like a film.',
    example: (design: string) => `Or open the ${design} example`,
    exampleText: (design: string) => `Open the ${design} example`,
    moments: 'One link, and this happens',
    moods: 'Choose your mood',
    moodsText: 'Seven designs, each in light and dark. Tap one to see it open.',
    moodsList: 'Seven designs, each in light and dark',
    cardAlt:
      'A card that says “Dear Sara, you are invited, by name”, signed by the couple and sealed.',
    byName: 'Invite every guest by name',
    byNameText:
      'Type a name, and that guest gets an invitation of their own: a link that greets them, and a photo with their name to send on WhatsApp. Signed by the two of you.',
    included: 'And it is all included',
    waiting: 'Your story is waiting',
    waitingText: 'Pick up where you left off. Everything is saved.',
    once: 'Once, for everything.',
    onceText:
      'No packages and no subscription. About ten minutes of details, and your invitation is ready to send.',
    onceLine: (price: string) => `${price}, once, for everything. No packages and no subscription.`,
    unsure: 'Not sure about something?',
    reply: (link: (label: string) => string) =>
      `Reply to this email or ${link('message us on WhatsApp')}. We are happy to help.`,
    replyText: 'Reply to this email, or message us on WhatsApp',
    because: (address: string) =>
      `You got this because ${address} signed in to Everlune. It is the only welcome email we will send.`,
    privacy: 'Privacy',
  },
  ar: {
    subject: (name?: string) => (name ? `${name}، وصلتك دعوة` : 'وصلتك دعوة'),
    preview: 'لمسة واحدة لتفتحها. هكذا سيشعر ضيوفك.',
    dear: (name: string) => `أهلًا ${name}،`,
    welcome: 'أهلًا بك في Everlune.',
    open: 'افتح دعواتي',
    create: 'أنشئ دعوتنا',
    heroAlt: (sealed: string) => `وصلتك دعوة. المس لتفتحها: ${sealed}.`,
    arriving: 'هذا ما سيشعر به ضيوفك حين تصلهم دعوتك: شيء مختوم، صُنع لكما، وينتظر لمسة واحدة.',
    imagine: 'تخيّل أن يصل هذا إلى كل من تحب: شيء مختوم، صُنع لكما، وينتظر لمسة واحدة.',
    film: 'وخلف الختم قصة حبكما، تُروى كفيلم.',
    example: (design: string) => `أو افتح مثال «${design}»`,
    exampleText: (design: string) => `افتح مثال «${design}»`,
    moments: 'رابط واحد، ويحدث هذا',
    moods: 'اختر التصميم الذي يشبهكما',
    moodsText: 'سبعة تصاميم، كل منها فاتح وداكن. المس أحدها لتراه يُفتح.',
    moodsList: 'سبعة تصاميم، كل منها فاتح وداكن',
    cardAlt: 'بطاقة مكتوب عليها «إلى سارة، ندعوك باسمك»، موقّعة من العروسين ومختومة.',
    byName: 'ادعُ كل ضيف باسمه',
    byNameText:
      'اكتب اسمًا، فيحصل ذلك الضيف على دعوة تخصه: رابط يرحّب به، وصورة باسمه ترسلها على واتساب، بتوقيعكما.',
    included: 'وكل هذا ضمن السعر',
    waiting: 'حكايتكما في انتظارك',
    waitingText: 'أكمل من حيث توقفت. كل شيء محفوظ.',
    once: 'مرة واحدة، لكل شيء.',
    onceText: 'بلا باقات ولا اشتراك. نحو عشر دقائق من التفاصيل، وتصبح دعوتك جاهزة للإرسال.',
    onceLine: (price: string) => `${price}، مرة واحدة، لكل شيء. بلا باقات ولا اشتراك.`,
    unsure: 'لديك سؤال؟',
    reply: (link: (label: string) => string) =>
      `ردّ على هذه الرسالة أو ${link('راسلنا على واتساب')}. يسعدنا أن نساعدك.`,
    replyText: 'ردّ على هذه الرسالة، أو راسلنا على واتساب',
    because: (address: string) =>
      `وصلتك هذه الرسالة لأن ${address} سجّل الدخول إلى Everlune. وهي رسالة الترحيب الوحيدة التي سنرسلها.`,
    privacy: 'الخصوصية',
  },
} as const;

const button = (href: string, label: string, dark = false) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:0 auto"><tr><td align="center" bgcolor="${dark ? GOLD : PLUM}" style="border-radius:999px"><a href="${href}" style="display:inline-block;padding:17px 36px;border:1px solid ${dark ? GOLD : PLUM};border-radius:999px;font-family:${SANS};font-size:17px;line-height:20px;font-weight:600;color:${dark ? NIGHT : '#ffffff'};text-decoration:none">${label}</a></td></tr></table>`;

const title = (text: string, color = INK) =>
  `<h2 style="margin:0;font-family:${SERIF};font-size:30px;line-height:37px;font-weight:400;color:${color}">${text}</h2>`;

const paragraph = (html: string, style = '') =>
  `<p style="margin:14px 0 0;font-family:${SANS};font-size:17px;line-height:27px;color:${MUTED};${style}">${html}</p>`;

const row = (html: string, { color = '#ffffff', padding = '56px 40px', align = 'center' } = {}) =>
  `<tr><td class="pad" align="${align}" bgcolor="${color}" style="padding:${padding};background:${color}">${html}</td></tr>`;

const moment = ([name, text]: Item, index: number) =>
  `<tr><td width="56" valign="top" style="padding:${index === 0 ? '0' : '26px'} 0 0"><div style="width:38px;height:38px;border:1px solid #c8a670;border-radius:50%;font-family:${SERIF};font-size:18px;line-height:38px;text-align:center;color:${BRONZE}">${String(index + 1)}</div></td><td valign="top" style="text-align:start;padding:${index === 0 ? '0' : '26px'} 0 0"><p style="margin:0;font-family:${SERIF};font-size:21px;line-height:28px;color:${INK}">${name}</p><p style="margin:4px 0 0;font-family:${SANS};font-size:16px;line-height:25px;color:${MUTED}">${text}</p></td></tr>`;

const design = (language: Language) => (id: TemplateId) => {
  const name = templateInfo(id).name[language];
  return `<td width="33.33%" valign="top" align="center" style="padding:0 5px 18px"><a href="${SITE}${localHref(showcaseHref(id), language)}" style="text-decoration:none;color:${INK}"><img src="${PICTURES[language]}/opening-${id}.jpg" width="164" alt="${name}: ${SEALED[id][language]}" style="display:block;width:100%;height:auto;border:0;border-radius:12px;font-family:${SANS};font-size:13px;line-height:18px;color:${MUTED}"><span style="display:block;padding-top:9px;font-family:${SERIF};font-size:17px;line-height:22px;color:${INK}">${name}</span></a></td>`;
};

const pairs = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) =>
    items.slice(i * size, (i + 1) * size),
  );

const included = ([name, text]: Item) =>
  `<td class="half" width="50%" valign="top" style="text-align:start;padding:0 12px 26px"><p style="margin:0;font-family:${SERIF};font-size:19px;line-height:26px;color:${INK}">${name}</p><p style="margin:4px 0 0;font-family:${SANS};font-size:15px;line-height:23px;color:${MUTED}">${text}</p></td>`;

export const welcomeEmail = ({
  to,
  name,
  look,
  language = DEFAULT_LANGUAGE,
  hasInvitation,
}: {
  readonly to: string;
  readonly name: string | null;
  /** The design they last chose to create with. */
  readonly look?: Look | undefined;
  readonly language?: Language;
  /** They have an invitation already: it is what they are led to, and the price is behind them. */
  readonly hasInvitation: boolean;
}): Email => {
  const copy = COPY[language];
  const pictures = PICTURES[language];
  const price = PRICE.label[language];
  const first = greetingName(name);
  const shown = look?.template ?? 'floral';
  const style: ShowcaseTemplateId = look?.mood === 'dark' ? `${shown}-dark` : shown;
  const designName = templateInfo(shown).name[language];
  const example = `${SITE}${localHref(showcaseHref(style), language)}`;
  const start = `${SITE}${hasInvitation ? '/account' : createHref(look && style)}`.replaceAll(
    '&',
    '&amp;',
  );
  const startLabel = hasInvitation ? copy.open : copy.create;
  const subject = copy.subject(first);
  const others = TEMPLATES.map(({ id }) => id).filter((id) => id !== shown);
  const greeting = first ? copy.dear(`<bdi>${escape(first)}</bdi>`) : copy.welcome;

  const html = `<!doctype html>
<html lang="${language}" dir="${directionOf(language)}" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
<title>${escape(subject)}</title>
<style>
:root{color-scheme:light}
@media (max-width:520px){
.pad{padding-left:22px!important;padding-right:22px!important}
.half{display:block!important;width:auto!important}
.big{font-size:36px!important;line-height:43px!important}
}
</style>
</head>
<body dir="${directionOf(language)}" style="margin:0;padding:0;background:${MIST};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${copy.preview}${'&#847;&zwnj;&nbsp;'.repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${MIST}" style="background:${MIST}"><tr><td align="center" style="padding:0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td align="center" bgcolor="${NIGHT}" style="padding:34px 20px 6px;background:${NIGHT}"><a href="${SITE}${localHref('/', language)}" style="text-decoration:none"><img src="${PICTURES.en}/logo.png" width="154" alt="Everlune" style="display:block;width:154px;height:auto;border:0;font-family:${SERIF};font-size:26px;color:${GOLD}"></a></td></tr>
<tr><td bgcolor="${NIGHT}" style="padding:0;background:${NIGHT}"><a href="${example}" style="text-decoration:none"><img src="${pictures}/hero-${shown}.jpg" width="600" alt="${copy.heroAlt(SEALED[shown][language])}" style="display:block;width:100%;height:auto;border:0;font-family:${SERIF};font-size:24px;line-height:34px;text-align:center;color:${GOLD}"></a></td></tr>
${row(
  `<h1 class="big" style="margin:0;font-family:${SERIF};font-size:44px;line-height:52px;font-weight:400;color:${INK}">${greeting}</h1>
${paragraph(hasInvitation ? copy.arriving : copy.imagine, 'margin-top:20px')}
${paragraph(copy.film)}
<div style="height:30px;line-height:30px">&nbsp;</div>
${button(start, startLabel)}
<p style="margin:20px 0 0;font-family:${SANS};font-size:16px;line-height:24px"><a href="${example}" style="color:${PLUM};text-decoration:underline">${copy.example(designName)}</a></p>`,
  { padding: '48px 48px 56px' },
)}
${row(
  `${title(copy.moments)}
<div style="height:32px;line-height:32px">&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:460px">${MOMENTS[language].map(moment).join('')}</table>`,
  { color: '#fbf8fa' },
)}
${row(
  `${title(copy.moods)}
${paragraph(copy.moodsText)}
<div style="height:30px;line-height:30px">&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${pairs(
    others,
    3,
  )
    .map((ids) => `<tr>${ids.map(design(language)).join('')}</tr>`)
    .join('')}</table>`,
  { padding: '56px 28px 38px' },
)}
<tr><td bgcolor="${MIST}" style="padding:0;background:${MIST}"><img src="${pictures}/by-name.jpg" width="600" alt="${copy.cardAlt}" style="display:block;width:100%;height:auto;border:0;font-family:${SANS};font-size:15px;line-height:22px;color:${MUTED}"></td></tr>
${row(
  `${title(copy.byName)}
${paragraph(copy.byNameText)}`,
  { color: MIST, padding: '14px 48px 56px' },
)}
${row(
  `${title(copy.included)}
<div style="height:32px;line-height:32px">&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${pairs(
    INCLUDED[language],
    2,
  )
    .map((items) => `<tr>${items.map(included).join('')}</tr>`)
    .join('')}</table>`,
  { padding: '56px 28px 30px' },
)}
${row(
  `${
    hasInvitation
      ? `${title(copy.waiting, '#ffffff')}${paragraph(copy.waitingText, `color:${NIGHT_TEXT}`)}`
      : `<p style="margin:0;font-family:${SERIF};font-size:54px;line-height:60px;color:${GOLD}">${price}</p>
<p style="margin:8px 0 0;font-family:${SERIF};font-size:24px;line-height:32px;color:#ffffff">${copy.once}</p>
${paragraph(copy.onceText, `color:${NIGHT_TEXT}`)}`
  }
<div style="height:30px;line-height:30px">&nbsp;</div>
${button(start, startLabel, true)}`,
  { color: NIGHT, padding: '60px 44px 64px' },
)}
${row(
  `<p style="margin:0;font-family:${SERIF};font-size:21px;line-height:30px;color:${INK}">${copy.unsure}</p>
${paragraph(
  copy.reply((label) => `<a href="${CONTACT.whatsapp}" style="color:${PLUM}">${label}</a>`),
  'margin-top:6px;font-size:16px;line-height:25px',
)}
<p style="margin:34px 0 0;padding:24px 0 0;border-top:1px solid ${LINE};font-family:${SANS};font-size:13px;line-height:20px;color:#6d5967">${copy.because(`<span dir="ltr" style="white-space:nowrap">${escape(to)}</span>`)} <a href="${SITE}/privacy" style="color:#6d5967">${copy.privacy}</a></p>`,
  { padding: '44px 40px 48px' },
)}
</table>
</td></tr></table>
</body>
</html>
`;

  const list = (items: readonly Item[]) =>
    items.map(([heading, text]) => `- ${heading}: ${text}`).join('\n');
  const text = `${first ? copy.dear(first) : copy.welcome}

${hasInvitation ? copy.arriving : copy.imagine} ${copy.film}

${startLabel}: ${start.replaceAll('&amp;', '&')}
${copy.exampleText(designName)}: ${example}

${copy.moments.toUpperCase()}
${list(MOMENTS[language])}

${copy.moods.toUpperCase()}
${copy.moodsList}: ${TEMPLATES.map((item) => item.name[language]).join(language === 'ar' ? '، ' : ', ')}.

${copy.byName.toUpperCase()}
${copy.byNameText}

${copy.included.toUpperCase()}
${list(INCLUDED[language])}
${hasInvitation ? '' : `\n${copy.onceLine(price)}\n`}
${copy.unsure} ${copy.replyText}: ${CONTACT.whatsapp}

${copy.because(to)}
${copy.privacy}: ${SITE}/privacy
`;

  return { to, subject, text, html };
};
