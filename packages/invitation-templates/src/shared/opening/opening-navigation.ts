/**
 * Lets a page keep the opening (Floral's envelope, Deco's doors…) closed on the next
 * client-side navigation: the template examples' light/dark switch, which keeps the visitor at
 * the same point in the story, should not cover the page (and scroll it back to the top) with
 * it. Module state, shared by the switcher and every template's `Opening` island within the
 * browser's client bundle: one copy only, or the flag set by the switcher is never read.
 *
 * A flag rather than a target path: during a client-side navigation the new page renders
 * before the address bar changes, so the path cannot be compared at that point.
 */
let keepNextClosed = false;

/** Call just before navigating: the next page's opening stays closed. */
export const keepNextEnvelopeClosed = () => {
  keepNextClosed = true;
};

/** Read by the island when it mounts (repeatable, for React's double render in development). */
export const nextEnvelopeKeptClosed = (): boolean => keepNextClosed;

/** Cleared by the island once mounted: the request covers one page only. */
export const clearKeptClosed = () => {
  keepNextClosed = false;
};
