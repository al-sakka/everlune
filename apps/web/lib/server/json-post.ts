/**
 * Reads a small JSON body posted by one of our own pages: no cross-site posting, and nothing
 * bigger than `maxBytes`. Shared by the endpoints guests use without signing in.
 */
export type JsonPost =
  { readonly ok: true; readonly body: unknown } | { readonly ok: false; readonly status: number };

export const readJsonPost = async (request: Request, maxBytes: number): Promise<JsonPost> => {
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (origin && host && new URL(origin).host !== host.split(',')[0]?.trim()) {
    return { ok: false, status: 403 };
  }
  if (!request.headers.get('content-type')?.startsWith('application/json')) {
    return { ok: false, status: 415 };
  }
  const text = await request.text();
  if (text.length > maxBytes) return { ok: false, status: 413 };
  try {
    return { ok: true, body: JSON.parse(text) };
  } catch {
    return { ok: false, status: 400 };
  }
};
