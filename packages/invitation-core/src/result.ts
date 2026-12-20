/**
 * Minimal discriminated-union result type used for expected failures.
 * Exceptions are reserved for programmer errors (e.g. registering an invalid template).
 */
export type Result<T, E> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
export const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
