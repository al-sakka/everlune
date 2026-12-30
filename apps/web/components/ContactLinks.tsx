import { CONTACT } from '@/lib/contact';
import { EmailLink } from './EmailLink';

/** The two ways to reach us, inside a sentence. */
export function ContactLinks() {
  return (
    <>
      <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer">
        WhatsApp
      </a>{' '}
      or <EmailLink>email</EmailLink>
    </>
  );
}
