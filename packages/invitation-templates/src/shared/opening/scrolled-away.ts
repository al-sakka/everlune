/**
 * Whether the guest has scrolled away from the top, for `useSyncExternalStore`: hides the scroll
 * cue. The position is read once the scrolled frame has been drawn; inside the scroll event the
 * read would force an extra style pass on every frame, which weak devices cannot spare.
 */
export const subscribeScroll = (onChange: () => void) => {
  let afterFrame: ReturnType<typeof setTimeout> | undefined;
  const scroll = () => {
    afterFrame ??= setTimeout(() => {
      afterFrame = undefined;
      onChange();
    });
  };
  window.addEventListener('scroll', scroll, { passive: true });
  return () => {
    clearTimeout(afterFrame);
    window.removeEventListener('scroll', scroll);
  };
};

export const scrolledAway = () => window.scrollY > 24;
