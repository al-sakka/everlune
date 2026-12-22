/**
 * English engine messages — the source of truth for message keys.
 * Placeholders use `{name}` syntax and are filled by `translate()`.
 */
export const en = {
  'couple.names': '{partner1} & {partner2}',
  'hero.eyebrow': 'Together with their families',
  'hero.request': 'request the pleasure of your company at their wedding',
  'hero.saveTheDate': 'Save the date',

  'section.couple.title': 'The Couple',
  'section.story.title': 'Our Story',
  'section.countdown.title': 'Counting the days',
  'section.details.title': 'The Celebration',
  'section.location.title': 'The Venue',
  'section.gallery.title': 'Moments',
  'section.schedule.title': 'Schedule',
  'section.rsvp.title': 'RSVP',
  'section.closing.title': 'With love',

  'details.date': 'Date',
  'details.time': 'Time',
  'details.venue': 'Venue',
  'details.dressCode': 'Dress code',
  'details.timeRange': '{start} – {end}',
  'details.addToCalendar': 'Add to calendar',

  'location.openMap': 'Open in maps',

  'countdown.label': 'Time remaining until the wedding',
  'countdown.days': 'Days',
  'countdown.hours': 'Hours',
  'countdown.minutes': 'Minutes',
  'countdown.seconds': 'Seconds',
  'countdown.today': 'The day has arrived',
  'countdown.passed': 'Thank you for celebrating with us',

  'rsvp.deadline': 'Kindly reply by {date}',
  'rsvp.action.link': 'Respond online',
  'rsvp.action.email': 'Reply by email',
  'rsvp.action.phone': 'Call to reply',
  'rsvp.action.whatsapp': 'Reply on WhatsApp',
  'rsvp.emailSubject': 'RSVP — {names}',

  'opening.invited': 'You are invited',
  'opening.dear': 'Dear {guest}',
  'opening.hint': 'Tap to open',
  'opening.action': 'Open the invitation',
  'opening.scroll': 'Scroll',
  'music.play': 'Play music',
  'music.pause': 'Pause music',

  'gallery.label': 'Photo gallery',
  'meta.title': '{names} — {date}',
  'meta.description': 'You are invited to the wedding of {names} on {date} at {venue}.',
  'calendar.title': 'Wedding of {names}',
} as const;
