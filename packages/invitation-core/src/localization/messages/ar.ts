import type { Messages } from './index';

/** Arabic engine messages. Must define every key of the English catalog. */
export const ar = {
  'couple.names': '{partner1} و{partner2}',
  'hero.eyebrow': 'بكل الحب والفرح',
  'hero.request': 'يتشرفون بدعوتكم لحضور حفل زفافهم',
  'hero.saveTheDate': 'احفظوا التاريخ',

  'section.couple.title': 'العروسان',
  'section.story.title': 'قصتنا',
  'section.countdown.title': 'العد التنازلي',
  'section.details.title': 'تفاصيل الحفل',
  'section.location.title': 'مكان الحفل',
  'section.gallery.title': 'لحظاتنا',
  'section.schedule.title': 'برنامج الحفل',
  'section.rsvp.title': 'تأكيد الحضور',
  'section.closing.title': 'بكل الحب',

  'details.date': 'التاريخ',
  'details.time': 'الوقت',
  'details.venue': 'المكان',
  'details.dressCode': 'اللباس',
  'details.timeRange': '{start} – {end}',
  'details.addToCalendar': 'أضف إلى التقويم',

  'location.openMap': 'افتح في الخرائط',

  'countdown.label': 'الوقت المتبقي حتى يوم الزفاف',
  'countdown.days': 'أيام',
  'countdown.hours': 'ساعات',
  'countdown.minutes': 'دقائق',
  'countdown.seconds': 'ثوانٍ',
  'countdown.today': 'لقد حان اليوم الموعود',
  'countdown.passed': 'شكراً لمشاركتكم فرحتنا',

  'rsvp.deadline': 'يرجى تأكيد الحضور قبل {date}',
  'rsvp.action.link': 'أكّد حضورك',
  'rsvp.action.email': 'الرد عبر البريد الإلكتروني',
  'rsvp.action.phone': 'اتصل لتأكيد الحضور',
  'rsvp.action.whatsapp': 'الرد عبر واتساب',
  'rsvp.emailSubject': 'تأكيد الحضور — {names}',

  'opening.invited': 'أنتم مدعوون',
  'opening.dear': 'إلى {guest}',
  'opening.hint': 'اضغط لفتح الدعوة',
  'opening.action': 'افتح الدعوة',
  'opening.scroll': 'مرّر للأسفل',
  'music.play': 'تشغيل الموسيقى',
  'music.pause': 'إيقاف الموسيقى',

  'gallery.label': 'معرض الصور',
  'meta.title': '{names} — {date}',
  'meta.description': 'ندعوكم لحضور حفل زفاف {names} يوم {date} في {venue}.',
  'calendar.title': 'حفل زفاف {names}',
} as const satisfies Messages;
