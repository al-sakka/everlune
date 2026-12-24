import { recordTransaction } from '@/lib/server/checkout';
import { paymobConfig, verifyRedirect } from '@/lib/server/paymob';
import { publicOrigin } from '@/lib/server/request';

const redirect = (location: string) =>
  new Response(null, { status: 303, headers: { Location: location, 'Cache-Control': 'no-store' } });

/**
 * Where Paymob sends the browser after a payment (when it redirects, e.g. after 3-D Secure).
 * The query carries the transaction and its signature; it is verified like a notification.
 */
export async function GET(request: Request) {
  const origin = await publicOrigin();
  const config = paymobConfig();
  if (!config) return redirect(`${origin}/checkout`);
  const transaction = await verifyRedirect(config, new URL(request.url).searchParams);
  if (!transaction) return redirect(`${origin}/checkout`);
  const result = await recordTransaction(config, transaction);
  if (result.outcome === 'paid') return redirect(`${origin}/create/${result.order.invitationId}`);
  return redirect(`${origin}/checkout?payment=declined`);
}
