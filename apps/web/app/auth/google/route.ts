import { authorizationUrl, googleConfig } from '@/lib/server/google';
import { beginAttempt } from '@/lib/server/oauth-state';
import { publicOrigin, safeNext } from '@/lib/server/request';

/** Starts "Sign in with Google": remembers the attempt, then sends the browser to Google. */
export async function GET(request: Request) {
  const next = new URL(request.url).searchParams.get('next');
  const origin = await publicOrigin();
  const config = googleConfig();
  if (!config) {
    return Response.redirect(
      `${origin}/sign-in?error=unconfigured&next=${encodeURIComponent(safeNext(next))}`,
      303,
    );
  }
  const attempt = await beginAttempt(next);
  const url = await authorizationUrl(config, {
    redirectUri: `${origin}/auth/google/callback`,
    state: attempt.state,
    nonce: attempt.nonce,
    verifier: attempt.verifier,
  });
  return new Response(null, {
    status: 303,
    headers: { Location: url, 'Cache-Control': 'no-store' },
  });
}
