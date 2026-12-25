import type { RenderContext } from '@everlune/invitation-core';

/** localStorage key recording that this device has opened this invitation, whatever its template. */
export const openingStorageKey = (context: RenderContext) =>
  `everlune:opened:${context.invitationId}`;

/**
 * Pages whose <html> carries this attribute (the template examples) play the opening on
 * every load, reloads included, instead of once per device.
 */
export const SHOWCASE_ATTRIBUTE = 'data-showcase';

/**
 * Inline script for the frame, run before first paint. On a first visit (per device, per
 * invitation; every load on a template example), outside iframes and without a reduced-motion
 * preference, it marks <html> with `data-envelope`, which hides the page (each template's
 * cinema.module.css) until the `Opening` island shows the template's opening. `?envelope` in the URL forces it, also inside an iframe
 * (the homepage's phone preview, which opens it itself). If the island never
 * mounts (no JavaScript bundle, an error), the page is revealed after a few seconds.
 */
export const openingScript = (storageKey: string) =>
  `(function(d){try{var f=/[?&]envelope\\b/.test(location.search);` +
  `if((self!==top&&!f)||matchMedia("(prefers-reduced-motion: reduce)").matches)return;` +
  `if(!f&&!d.hasAttribute("${SHOWCASE_ATTRIBUTE}")&&localStorage.getItem(${JSON.stringify(storageKey).replace(/</g, '\\u003c')}))return;` +
  `d.dataset.envelope="";setTimeout(function(){if(d.dataset.envelope==="")delete d.dataset.envelope},6e3)}catch(e){}})(document.documentElement)`;

/**
 * The same decision as `openingScript`, for the island. Needed on client-side navigations
 * (e.g. from the homepage to a template example), where inline scripts do not run. Keep the
 * two in step.
 */
export const sealsOnArrival = (storageKey: string): boolean => {
  try {
    const forced = /[?&]envelope\b/.test(window.location.search);
    if (window.self !== window.top && !forced) return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    return (
      forced ||
      document.documentElement.hasAttribute(SHOWCASE_ATTRIBUTE) ||
      !window.localStorage.getItem(storageKey)
    );
  } catch {
    return false;
  }
};
