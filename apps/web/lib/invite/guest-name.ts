import { GUEST_NAME_MAX, tidyGuestName } from '@everlune/invitation-react/guest-name';

/** A guest's name as typed, tidied; empty when it is too long or has nothing to read. */
export const cleanGuestName = (raw: string): string => {
  const name = tidyGuestName(raw);
  return name.length <= GUEST_NAME_MAX && /[\p{L}\p{N}\p{P}\p{S}]/u.test(name) ? name : '';
};
