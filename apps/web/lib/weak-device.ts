/**
 * A weak device, by the same rule as the invitations' light rendering (`needsLite` in
 * invitation-react's WorldSnap): little memory, a phone with few cores, or one that dropped frames.
 */
export const isWeak = () => {
  try {
    if (window.sessionStorage.getItem('everlune:lite')) return true;
  } catch {
    // Blocked storage: decide from the device alone.
  }
  const { deviceMemory, hardwareConcurrency } = navigator as Navigator & { deviceMemory?: number };
  return (
    deviceMemory !== undefined &&
    (deviceMemory <= 4 ||
      (hardwareConcurrency <= 4 && window.matchMedia('(pointer: coarse)').matches))
  );
};
