'use server';

import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { emailFromEnv, sendEmail } from '@/lib/server/email';
import { declineTransfer, getTransfer, mayApprove } from '@/lib/server/instapay';
import { transferApproved, transferNotFound } from '@/lib/server/instapay-emails';
import { approveTransfer } from '@/lib/server/payments';
import { getPlatform } from '@/lib/server/platform';
import { currentUser, publicOrigin } from '@/lib/server/request';

/**
 * Approves a transfer, or says it was not received, and tells the customer. Server actions are
 * public endpoints, so who is asking is checked here, not only on the page.
 */
export async function decideTransferAction(form: FormData): Promise<void> {
  const user = await currentUser();
  if (!user || !mayApprove(user)) return;
  const [orderId, decision] = [form.get('order'), form.get('decision')];
  if (typeof orderId !== 'string' || !/^[a-z0-9]{20}$/.test(orderId)) return;

  const { db } = await getPlatform();
  const [origin, email] = [await publicOrigin(), emailFromEnv()];
  const before = await getTransfer(db, orderId);
  if (!before) return;
  if (decision === 'approve') {
    const paid = await approveTransfer(db, orderId, Date.now());
    if (paid && email) {
      after(() => sendEmail(email, transferApproved(before, paid.invitationId, origin)));
    }
  } else if (decision === 'decline') {
    const declined = await declineTransfer(db, orderId, Date.now());
    if (declined && email && !before.paidOtherwise) {
      after(() => sendEmail(email, transferNotFound(before, origin)));
    }
  }
  revalidatePath('/account/payments');
}
