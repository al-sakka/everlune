import { currentUser } from '@/lib/server/request';

/** Whether this browser is signed in, for pages that are the same for everyone (SignOutIfSignedIn). */
export async function GET() {
  const signedIn = (await currentUser()) !== null;
  return Response.json({ signedIn }, { headers: { 'Cache-Control': 'no-store' } });
}
