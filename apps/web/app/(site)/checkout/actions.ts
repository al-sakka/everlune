'use server';

import { after } from 'next/server';
import { allow } from '@/lib/server/auth';
import { emailFromEnv, sendEmail } from '@/lib/server/email';
import {
  claimTransfer,
  getTransfer,
  instapayConfig,
  senderName,
  withdrawTransfer,
} from '@/lib/server/instapay';
import { transferToCheck } from '@/lib/server/instapay-emails';
import { getPlatform } from '@/lib/server/platform';
import { currentUser, publicOrigin } from '@/lib/server/request';

export type ClaimResult = 'ok' | 'name' | 'busy' | 'gone';

const ORDER_ID = /^[a-z0-9]{20}$/;
const HOUR = 60 * 60 * 1000;

/** "I have sent it": the owner is emailed to check. It unlocks nothing by itself. */
export async function claimTransferAction(orderId: string, name: string): Promise<ClaimResult> {
  const user = await currentUser();
  if (!user || !instapayConfig() || !ORDER_ID.test(orderId)) return 'gone';
  const sender = senderName(name);
  if (!sender) return 'name';
  const { db } = await getPlatform();
  const now = Date.now();
  if (!(await allow(db, `transfer:${user.id}`, 6, HOUR, now))) return 'busy';
  if (!(await claimTransfer(db, { orderId, userId: user.id, sender, now }))) return 'gone';
  const [transfer, origin, email] = [
    await getTransfer(db, orderId),
    await publicOrigin(),
    emailFromEnv(),
  ];
  if (transfer && email) {
    after(() => sendEmail(email, transferToCheck(transfer, origin)));
  }
  return 'ok';
}

/** "I have not sent it yet": back to the ways to pay. */
export async function withdrawTransferAction(orderId: string): Promise<void> {
  const user = await currentUser();
  if (!user || !ORDER_ID.test(orderId)) return;
  await withdrawTransfer((await getPlatform()).db, { orderId, userId: user.id, now: Date.now() });
}
