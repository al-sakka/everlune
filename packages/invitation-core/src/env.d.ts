/**
 * The core targets every JS runtime (Node, browsers, edge workers) and deliberately omits the
 * DOM lib so browser globals cannot leak into domain logic. The WHATWG URL class is available
 * in all of those runtimes; this declares the subset the core uses.
 */
declare class URL {
  constructor(url: string, base?: string);
  readonly protocol: string;
  readonly hostname: string;
  readonly username: string;
  readonly password: string;
  readonly href: string;
}
