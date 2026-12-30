import type { Metadata } from 'next';
import Link from 'next/link';
import { ContactLinks } from '@/components/ContactLinks';
import { PolicyPage } from '@/components/PolicyPage';

export const metadata: Metadata = {
  title: 'Refunds',
  description: 'When Everlune gives your money back, and how to ask.',
};

export default function RefundsPage() {
  return (
    <PolicyPage
      title="Refunds"
      summary="Changed your mind before publishing? You have 7 days to get all your money back."
    >
      <h2>You get a full refund if</h2>
      <ul>
        <li>You ask within 7 days of paying and have not published your invitation.</li>
        <li>
          Something on our side stops your invitation from working and we cannot fix it, whether or
          not you have published.
        </li>
        <li>You were charged twice for the same invitation.</li>
      </ul>

      <h2>When we cannot refund</h2>
      <p>
        Once your invitation is published, it has been delivered, so we do not refund a change of
        mind. You can still edit it, as our <Link href="/terms">terms</Link> describe.
      </p>
      <p>
        The AI portrait resembles your childhood photos but is not an exact likeness. If you do not
        like it, you can try other photos or leave it out.
      </p>

      <h2>How to ask</h2>
      <p>
        Write to us by <ContactLinks />, with the email address of your account. We return the money
        the way you paid: to your card, or by InstaPay. Your bank decides how long it takes to
        appear.
      </p>
      <p>After a refund, we may close the invitation and its link.</p>

      <h2>Your rights</h2>
      <p>This policy does not limit any right you have under Egyptian consumer protection law.</p>
    </PolicyPage>
  );
}
