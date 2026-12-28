import { signInWithProvider } from '@/lib/server/auth';
import { safeEqual } from '@/lib/server/crypto';
import { exchangeCode, googleConfig } from '@/lib/server/google';
import { takeAttempt } from '@/lib/server/oauth-state';
import { getPlatform } from '@/lib/server/platform';
import { publicOrigin, startSession } from '@/lib/server/request';

const redirect = (location: string) =>
  new Response(null, { status: 303, headers: { Location: location, 'Cache-Control': 'no-store' } });

/** Google sends the browser back here with a one-time code (or an error). */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const origin = await publicOrigin();
  const attempt = await takeAttempt();
  const back = (error: string) =>
    redirect(
      `${origin}/sign-in?error=${error}&next=${encodeURIComponent(attempt?.next ?? '/checkout')}`,
    );

  const config = googleConfig();
  if (!config) return back('unconfigured');
  // The person closed Google's screen or refused: not an error worth logging.
  if (params.get('error')) return back('cancelled');

  const code = params.get('code');
  const state = params.get('state');
  if (!attempt || !code || !state || !safeEqual(state, attempt.state)) return back('expired');

  const profile = await exchangeCode(config, {
    code,
    redirectUri: `${origin}/auth/google/callback`,
    verifier: attempt.verifier,
    nonce: attempt.nonce,
    now: Date.now(),
  });
  if (typeof profile === 'string') {
    if (profile !== 'exchange-failed') console.warn('[everlune] Google sign-in refused', profile);
    return back(profile === 'unverified-email' ? 'unverified' : 'google');
  }

  const { db } = await getPlatform();
  const user = await signInWithProvider(db, profile, Date.now());
  await startSession(db, user.id, Date.now());
  return redirect(`${origin}${attempt.next}`);
}
