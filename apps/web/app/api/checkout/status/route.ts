import { checkoutStatus } from '@/lib/server/checkout';
import { currentUser } from '@/lib/server/request';

/** The checkout page polls this until the payment is confirmed. */
export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  const user = await currentUser();
  if (!user) return Response.json({ status: 'signed-out' }, { status: 401, headers });
  const order = new URL(request.url).searchParams.get('order') ?? '';
  const status = await checkoutStatus(user, order);
  return Response.json(status, { status: status.status === 'not-found' ? 404 : 200, headers });
}
