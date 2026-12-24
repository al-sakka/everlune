/**
 * A readable link from the couple's names (`layla-and-omar`). Shared by the server, which
 * appends `-2`, `-3`… until the link is free, and the form, which shows it straight away.
 */
export const slugFromNames = (names: readonly string[]): string => {
  const words = names
    .map((name) =>
      name
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, ''),
    )
    .filter(Boolean);
  return (words.length > 0 ? words.join('-and-') : 'our-wedding').slice(0, 40).replace(/-+$/, '');
};
