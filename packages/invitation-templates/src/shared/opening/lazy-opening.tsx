'use client';

import {
  lazy,
  Suspense,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentType,
} from 'react';

const neverChanges = () => () => undefined;

/**
 * An `Opening` island in a script of its own. Next bundles every template's islands together on
 * every invitation page, so without this each guest would download the opening of every design.
 *
 * The server (and the unit tests' static render) only writes the island's empty root, which is
 * what `Opening` itself renders until it has hydrated: `rootClass` must be the class of that
 * element.
 *
 * On a full load a Suspense boundary lets the rest of the page hydrate without waiting for the
 * opening (`openingScript` keeps the page hidden in the meantime). On a client-side navigation
 * there is none, on purpose: the previous page stays up until the opening is ready, rather than
 * the new page appearing uncovered for a moment.
 *
 * If the script cannot be fetched the invitation simply has no opening: `openingScript` reveals
 * the page by itself after a few seconds.
 */
export const lazyOpening = <Props extends object>(
  template: string,
  load: () => Promise<ComponentType<Props>>,
) => {
  // On this template's own page, fetched right away rather than after hydration, which takes a
  // slow phone a while. A failure here is retried, and handled, below.
  if (
    typeof document !== 'undefined' &&
    document.querySelector(`[data-template="${template}"]`) !== null
  ) {
    load().catch(() => undefined);
  }
  const Loaded = lazy(async () => ({
    default: await load().catch((): ComponentType<Props> => () => null),
  }));
  return function Opening(props: Props & { readonly rootClass: string }) {
    const hydrating = useSyncExternalStore(
      neverChanges,
      () => false,
      () => true,
    );
    const [fullLoad] = useState(() => {
      // Belongs to the page it was set on, not to the ones reached from it.
      if (!hydrating) delete document.documentElement.dataset['unsealed'];
      return hydrating;
    });
    // The seal hides and locks the whole document, which outlives this page: someone who leaves
    // before opening it (back to the homepage) must not take it along. Kept for when React only
    // pauses the page and brings it back.
    const seal = useRef<string | undefined>(undefined);
    useLayoutEffect(() => {
      const { dataset } = document.documentElement;
      if (seal.current !== undefined) dataset['envelope'] = seal.current;
      return () => {
        seal.current = dataset['envelope'];
        delete dataset['envelope'];
      };
    }, []);
    // Memoised so that this component's own update after hydrating leaves the boundary alone.
    return useMemo(() => {
      const { rootClass, ...rest } = props;
      const opening =
        typeof window === 'undefined' ? (
          <div data-opening="" className={rootClass} />
        ) : (
          <Loaded {...(rest as unknown as Props)} />
        );
      return fullLoad ? <Suspense fallback={null}>{opening}</Suspense> : opening;
    }, [props, fullLoad]);
  };
};
