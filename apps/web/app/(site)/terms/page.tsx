import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactLinks, PolicyPage } from '@/components/PolicyPage';
import { PRICE } from '@/lib/pricing';

export const metadata: Metadata = {
  title: 'Terms',
  description: 'What you get when you buy an Everlune invitation, and what we ask of you.',
};

export default function TermsPage() {
  return (
    <PolicyPage
      title="Terms"
      summary="What you get when you buy an invitation, and what we ask of you."
    >
      <h2>What you get</h2>
      <p>
        {PRICE.label} buys one wedding invitation: any of our designs, one link to share, and a
        guest list that collects replies. You can edit your invitation after you publish it. The
        link itself cannot change once published. If you use a discount code, you pay the price
        shown at checkout.
      </p>

      <h2>How long it stays online</h2>
      <p>
        Your invitation has no end date. If we ever have to close Everlune, we will email you at
        least 30 days before.
      </p>

      <h2>Your words and photos</h2>
      <ul>
        <li>They stay yours. You allow us to store and show them to run your invitation.</li>
        <li>
          Only upload photos you have the right to use, with the agreement of the people in them.
        </li>
        <li>
          Do not use Everlune for anything unlawful, hateful or misleading, or to pretend to be
          someone else. We may take down an invitation that does.
        </li>
        <li>
          We show your invitation in our own ads and social media only if you allow it in the
          editor. It is off unless you turn it on. Turn it off any time and we stop using your
          invitation.
        </li>
      </ul>

      <h2>The AI portrait</h2>
      <p>
        The portrait is made by a computer from your childhood photos. It will not be an exact
        likeness. When demand is high it may take several tries.
      </p>

      <h2>The Everlune line</h2>
      <p>
        A small “Made with Everlune” line appears at the end of your invitation. You can turn it off
        in the editor, under Farewell, then publish again.
      </p>

      <h2>Your account</h2>
      <p>
        You must be at least 18 to buy an invitation. Keep your email and Google account secure,
        because anyone who can use them can edit your invitation.
      </p>

      <h2>If something goes wrong</h2>
      <p>
        We work to keep invitations online, but no website is available every minute. Please check
        your date, time and venue before you share, and keep another way to reach your guests. If we
        fail to deliver what you paid for, our <Link href="/refunds">refund policy</Link> applies.
      </p>

      <h2>Law and changes</h2>
      <p>
        Egyptian law applies to these terms, and nothing here limits your rights as a consumer. If
        we change these terms, the version from the day you paid still covers that invitation.
      </p>
      <p>
        Questions? Write to us by <ContactLinks />.
      </p>
    </PolicyPage>
  );
}
