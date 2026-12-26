import { cookies } from 'next/headers';
import { readSource, SOURCE_COOKIE } from '@/lib/attribution';
import { recordStep } from '@/lib/server/funnel';
import { getPlatform } from '@/lib/server/platform';
import { clientAddress } from '@/lib/server/request';

/** Counts a visitor's step towards an order (components/Track.tsx). Always answers the same. */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
  // Only this site's own pages count.
  if (request.headers.get('sec-fetch-site') === 'cross-site') return done;
  const step = (await request.text()).slice(0, 20);
  try {
    await recordStep((await getPlatform()).db, {
      step,
      source: readSource((await cookies()).get(SOURCE_COOKIE)?.value),
      address: await clientAddress(),
      now: Date.now(),
    });
  } catch (error) {
    console.error('[everlune] step not counted', error instanceof Error ? error.message : error);
  }
  return done;
}
