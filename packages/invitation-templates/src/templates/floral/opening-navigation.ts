/**
 * Lets a page keep Floral's envelope closed on the next client-side navigation: the template
 * examples' light/dark switch, which keeps the visitor at the same point in the story, should
 * not cover the page (and scroll it back to the top) with the envelope. Module state, shared
 * by the switcher and the `Opening` island within the browser's client bundle.
 *
 * A flag rather than a target path: during a client-side navigation the new page renders
 * before the address bar changes, so the path cannot be compared at that point.
 */
let keepNextClosed = false;

/** Call just before navigating: the next page's envelope stays closed. */
export const keepNextEnvelopeClosed = () => {
  keepNextClosed = true;
};

/** Read by the island when it mounts (repeatable, for React's double render in development). */
export const nextEnvelopeKeptClosed = (): boolean => keepNextClosed;

/** Cleared by the island once mounted: the request covers one page only. */
export const clearKeptClosed = () => {
  keepNextClosed = false;
};
