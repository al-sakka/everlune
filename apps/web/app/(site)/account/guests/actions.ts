'use server';

import { revalidatePath } from 'next/cache';
import { getPlatform } from '@/lib/server/platform';
import { editableInvitation } from '@/lib/server/request';
import { deleteReply } from '@/lib/server/rsvps';

/** Removes one reply from the couple's guest list (a duplicate, a test reply). */
export async function deleteReplyAction(invitationId: string, replyId: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{8,32}$/.test(replyId)) return false;
  const access = await editableInvitation(invitationId);
  if (!access) return false;
  const removed = await deleteReply((await getPlatform()).db, invitationId, replyId);
  revalidatePath(`/account/guests/${invitationId}`);
  revalidatePath('/account');
  return removed;
}
