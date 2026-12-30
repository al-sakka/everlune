import type { Metadata } from 'next';
import { ContactLinks } from '@/components/ContactLinks';
import { PolicyPage } from '@/components/PolicyPage';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'What Everlune keeps about couples and their guests, and how to have it deleted.',
};

export default function PrivacyPage() {
  return (
    <PolicyPage
      title="Privacy"
      summary="We keep only what your invitation needs. We never sell it, and we delete it when you ask."
    >
      <h2>What we keep about couples</h2>
      <ul>
        <li>Your email address, and your name if you sign in with Google.</li>
        <li>What you write in your invitation, and the photos you upload.</li>
        <li>
          Your orders: the amount, the date, any discount code and where you heard about us. If you
          pay by InstaPay, also the name you tell us you paid from. Paymob handles your card
          details. They never reach us.
        </li>
      </ul>

      <h2>Childhood photos</h2>
      <p>
        If you add childhood photos, we use them only to create your portrait, and only after you
        confirm that you both agree. An AI model run by Cloudflare makes the portrait. The original
        photos stay private and never appear in your invitation. The finished portrait does.
      </p>

      <h2>Our ads and social media</h2>
      <p>
        If you allow it in the editor, we may show your invitation, with your names, story, photos
        and finished portrait, in Everlune’s own ads and social media. We never show your guest list
        or your original childhood photos. You can turn it off any time, and we then stop using your
        invitation. Copies that other people have already shared are outside our control.
      </p>

      <h2>What we keep about guests</h2>
      <p>
        When a guest replies, we keep their name, whether they are coming, how many people they
        reply for, and the phone number and note if they add them. The couple can see and export
        these replies. We do not use them for marketing.
      </p>
      <p>
        When a couple makes a personal invitation, we keep the guest’s name, the photo made with it
        and the couple’s signature. Anyone with that link can see them. Removing the invitation
        deletes the name and the photo.
      </p>

      <h2>Gift ideas</h2>
      <p>
        If a couple offers gift ideas, an AI model run by Cloudflare writes them from what the
        couple told us they love. We send it those answers, who the gift is for, the size of gift
        and the time zone of the venue, but not the couple’s names or anything about the guest. We
        do not keep what a guest asked for.
      </p>

      <h2>Who can see an invitation</h2>
      <p>
        Anyone with the link can open a published invitation. We ask search engines not to list
        invitations, but a link can be forwarded, so leave out anything you would not want shared.
      </p>

      <h2>Who helps us run Everlune</h2>
      <ul>
        <li>Cloudflare hosts the website, the data and the photos, and runs the AI models.</li>
        <li>Google signs you in, if you choose to.</li>
        <li>
          Resend delivers the sign-in codes, the one welcome email and messages about an InstaPay
          payment, and receives your email address for it.
        </li>
        <li>Paymob takes card payments, and receives your name and email address for them.</li>
      </ul>
      <p>These companies may process data outside Egypt.</p>

      <h2>Cookies and visit counts</h2>
      <p>
        We use cookies to keep you signed in, to recognise a device you asked us to remember for
        signing in (for 90 days), and to remember the design you chose, the discount code in your
        link and which link or website brought you here. We count how many people visit our main
        pages, without recording who they are. We have no advertising cookies. An invitation also
        remembers on the guest’s own device that it was opened, their music choice and their reply.
      </p>
      <p>
        To stop abuse, we briefly keep technical information such as an internet address, and clear
        it regularly.
      </p>

      <h2>How long we keep it, and your choices</h2>
      <p>
        We keep your account and invitation until you ask us to delete them. After that we keep only
        a scrambled form of your email address, so that we never send the welcome email twice. You
        can ask for a copy of your data, a correction or deletion by <ContactLinks />. Please write
        from the email address of your account, so we know it is you. We will finish within 30 days.
        We may keep the payment record if the law requires it.
      </p>
      <p>Guests can ask the couple to delete a reply, or ask us in the same way.</p>
    </PolicyPage>
  );
}
