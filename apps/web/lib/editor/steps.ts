/** The editor's steps, in order. Fields belong to a step by their top-level draft key. */
export const STEPS = [
  {
    id: 'couple',
    title: 'The couple',
    short: 'Couple',
    description: 'Your names, as they will appear on the invitation.',
    owns: ['bride', 'groom'],
  },
  {
    id: 'day',
    title: 'The day',
    short: 'Day',
    description: 'When and where you celebrate. Guests get a countdown and a calendar invite.',
    owns: ['event'],
  },
  {
    id: 'photos',
    title: 'Photos',
    short: 'Photos',
    description: 'A photo of you two to open the invitation, and a portrait of each of you.',
    owns: ['hero', 'couple'],
  },
  {
    id: 'story',
    title: 'Your story',
    short: 'Story',
    description: 'How it all began, told in a few lines and the moments that mattered.',
    owns: ['story', 'childhood'],
  },
  {
    id: 'details',
    title: 'Details',
    short: 'Details',
    description: 'Dress code, the programme, directions and a gallery of your favourite photos.',
    owns: ['details', 'schedule', 'location', 'gallery'],
  },
  {
    id: 'rsvp',
    title: 'RSVP & farewell',
    short: 'RSVP',
    description: 'How guests reply, and the words they read last.',
    owns: ['rsvp', 'closing', 'countdown', 'credit'],
  },
  {
    id: 'gifts',
    title: 'Gift ideas',
    short: 'Gifts',
    description: 'Tell us what you love, and AI helps your guests choose a gift you will enjoy.',
    owns: ['gifts'],
  },
  {
    id: 'look',
    title: 'The look',
    short: 'Look',
    description: 'Choose the design of your invitation, in light or dark.',
    owns: ['template', 'mood'],
  },
  {
    id: 'review',
    title: 'Review & publish',
    short: 'Publish',
    description: 'Check everything, choose your link and share it with your guests.',
    owns: ['promotion'],
  },
] as const;

export type StepId = (typeof STEPS)[number]['id'];

export const stepOfField = (field: string): StepId => {
  const head = field.split('.')[0] ?? '';
  return STEPS.find((step) => (step.owns as readonly string[]).includes(head))?.id ?? 'review';
};
