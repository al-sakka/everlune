/** Tiny semver helpers for `MAJOR.MINOR.PATCH` versions (no ranges, no pre-releases). */

const parts = (version: string): [number, number, number] =>
  version.split('.').map(Number) as [number, number, number];

export const compareVersions = (a: string, b: string): number => {
  const [pa, pb] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
};

/** `"1"` matches any 1.x.y; `"1.2.0"` matches exactly. */
export const satisfiesSpec = (version: string, spec: string): boolean =>
  spec.includes('.') ? version === spec : parts(version)[0] === Number(spec);
