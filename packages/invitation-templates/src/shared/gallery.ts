/**
 * Where a gallery photo goes: photos come in pairs, one pair per scroll stop, and an odd one out
 * at the end has the stage to itself. `of` counts the pairs for every photo, so both sides of a
 * pair keep the same time however many photos there are.
 */
export const galleryWindow = (index: number, count: number) => {
  const alone = index === count - 1 && count % 2 === 1;
  return {
    id: alone ? 'window-solo' : index % 2 === 0 ? 'window-a' : 'window-b',
    beat: Math.floor(index / 2),
    of: Math.ceil(count / 2),
  };
};
