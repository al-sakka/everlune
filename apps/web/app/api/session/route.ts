import { currentUser, keepSignedIn } from '@/lib/server/request';

/**
 * Whether this browser is signed in, for pages that are the same for everyone, and a visit that
 * keeps it signed in: a page cannot renew its cookie while it renders (AccountMenu.tsx asks).
 */
export async function GET() {
  const signedIn = (await currentUser()) !== null;
  if (signedIn) {
    // Not worth an error: the next visit renews it.
    await keepSignedIn().catch((error: unknown) => {
      console.error('[everlune] session not renewed', error instanceof Error ? error.message : '');
    });
  }
  return Response.json({ signedIn }, { headers: { 'Cache-Control': 'no-store' } });
}
