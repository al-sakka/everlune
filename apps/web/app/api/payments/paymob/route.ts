import { recordTransaction } from '@/lib/server/checkout';
import { paymobConfig, verifyTransaction } from '@/lib/server/paymob';

/**
 * Paymob's "transaction processed" notification: the authoritative signal that a payment went
 * through. Only signed notifications are acted on; a 2xx tells Paymob to stop retrying, so
 * errors on our side return 500 to have it try again.
 */
export async function POST(request: Request) {
  const config = paymobConfig();
  if (!config) return new Response('Payments are not configured', { status: 503 });

  const text = await request.text();
  if (text.length > 64 * 1024) return new Response('Too large', { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  // Other notification types (saved-card tokens, delivery status) are not used here.
  if (
    typeof body !== 'object' ||
    body === null ||
    (body as { type?: unknown }).type !== 'TRANSACTION'
  ) {
    return Response.json({ received: true });
  }

  const hmac = new URL(request.url).searchParams.get('hmac');
  const transaction = await verifyTransaction(config, body, hmac);
  if (!transaction) {
    console.warn('[everlune] Paymob notification with a bad signature');
    return new Response('Invalid signature', { status: 401 });
  }
  try {
    const result = await recordTransaction(config, transaction);
    return Response.json({ received: true, outcome: result.outcome });
  } catch (error) {
    console.error(
      '[everlune] could not record a payment',
      error instanceof Error ? error.message : error,
    );
    return new Response('Try again', { status: 500 });
  }
}
