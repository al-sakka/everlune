// Stand-ins for Google sign-in, Resend, Paymob's server API and Workers AI, for the browser tests. The app
// talks to them through the same code paths as the real services (GOOGLE_*_URL, RESEND_API_BASE,
// PAYMOB_API_BASE and EVERLUNE_AI_API_BASE point here; see playwright.config.ts). Each sign-in gets a new address, so every test is a new
// customer. Never used outside tests.
import { createHash, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

const PORT = Number(process.env.E2E_MOCK_PORT ?? 3299);
const GOOGLE_SECRET = 'e2e-google-secret';
const PAYMOB_SECRET = 'e2e-paymob-secret';

/** code → the authorization request it answers */
const codes = new Map();
/** customer email → their latest payment intention */
const intentions = new Map();
/** address → the last email sent to it */
const inboxes = new Map();
// Unique across runs: the local database keeps orders from earlier runs.
let nextOrderId = Date.now();

const json = (response, status, body) => {
  response.writeHead(status, { 'Content-Type': 'application/json' });
  response.end(JSON.stringify(body));
};

const readBody = (request) =>
  new Promise((resolve, reject) => {
    let text = '';
    request.on('data', (chunk) => (text += chunk));
    request.on('end', () => resolve(text));
    request.on('error', reject);
  });

const base64url = (value) => Buffer.from(value).toString('base64url');

createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://localhost:${PORT}`);
  try {
    // Google's consent screen: approve at once and send the browser back with a code.
    if (request.method === 'GET' && url.pathname === '/google/auth') {
      const q = url.searchParams;
      if (q.get('response_type') !== 'code' || q.get('code_challenge_method') !== 'S256') {
        return json(response, 400, { error: 'invalid_request' });
      }
      const code = randomUUID();
      codes.set(code, {
        clientId: q.get('client_id'),
        redirectUri: q.get('redirect_uri'),
        challenge: q.get('code_challenge'),
        nonce: q.get('nonce'),
        // A test can ask to be a particular account.
        email: q.get('as') ?? `e2e-${randomUUID().slice(0, 8)}@example.com`,
      });
      const back = new URL(q.get('redirect_uri') ?? '');
      back.searchParams.set('code', code);
      back.searchParams.set('state', q.get('state') ?? '');
      response.writeHead(302, { Location: back.toString() });
      return response.end();
    }

    // Google's token endpoint: checks the client secret, redirect URI and PKCE verifier.
    if (request.method === 'POST' && url.pathname === '/google/token') {
      const form = new URLSearchParams(await readBody(request));
      const grant = codes.get(form.get('code') ?? '');
      codes.delete(form.get('code') ?? '');
      const challenge = createHash('sha256')
        .update(form.get('code_verifier') ?? '')
        .digest('base64url');
      if (
        !grant ||
        form.get('client_secret') !== GOOGLE_SECRET ||
        form.get('client_id') !== grant.clientId ||
        form.get('redirect_uri') !== grant.redirectUri ||
        challenge !== grant.challenge
      ) {
        return json(response, 400, { error: 'invalid_grant' });
      }
      const claims = {
        iss: 'https://accounts.google.com',
        aud: grant.clientId,
        sub: `google-${grant.email}`,
        email: grant.email,
        email_verified: true,
        name: 'Layla Haddad',
        nonce: grant.nonce,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600,
      };
      const idToken = [base64url('{"alg":"RS256"}'), base64url(JSON.stringify(claims)), 'sig'];
      return json(response, 200, { id_token: idToken.join('.'), token_type: 'Bearer' });
    }

    // Resend: keeps the email for the test to read.
    if (request.method === 'POST' && url.pathname === '/resend/emails') {
      if (request.headers.authorization !== 'Bearer e2e-resend-key') {
        return json(response, 401, { name: 'invalid_api_key' });
      }
      const email = JSON.parse(await readBody(request));
      if (email.to.startsWith('refused')) return json(response, 422, { name: 'validation_error' });
      inboxes.set(email.to, [email, ...(inboxes.get(email.to) ?? [])]);
      return json(response, 200, { id: randomUUID() });
    }
    if (request.method === 'GET' && url.pathname === '/__inbox') {
      // Newest first.
      return json(response, 200, inboxes.get(url.searchParams.get('email')) ?? []);
    }

    // Paymob's Intention API.
    if (request.method === 'POST' && url.pathname === '/paymob/v1/intention/') {
      if (request.headers.authorization !== `Token ${PAYMOB_SECRET}`) {
        return json(response, 401, { detail: 'Invalid token' });
      }
      const body = JSON.parse(await readBody(request));
      // An account for which Paymob is down.
      if (body.billing_data?.email?.startsWith('e2e-no-cards-')) {
        return json(response, 503, { detail: 'Unavailable' });
      }
      const orderId = (nextOrderId += 1);
      const intention = {
        id: `pi_test_${randomUUID()}`,
        client_secret: `egy_csk_test_${randomUUID()}`,
        intention_order_id: orderId,
        amount: body.amount,
        currency: body.currency,
        special_reference: body.special_reference,
        payment_methods: body.payment_methods,
        notification_url: body.notification_url,
      };
      intentions.set(body.billing_data?.email, intention);
      return json(response, 201, intention);
    }

    // Workers AI, for the childhood portrait: a 1×1 picture, after long enough to be waited for.
    if (request.method === 'POST' && /^\/workers-ai\/.*\/flux/.test(url.pathname)) {
      request.resume();
      await new Promise((resolve) => setTimeout(resolve, 2500));
      const image =
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      return json(response, 200, { success: true, result: { image } });
    }

    // Workers AI, for gift ideas: names that say what was asked, so tests can check it.
    if (request.method === 'POST' && url.pathname.startsWith('/workers-ai/accounts/')) {
      const { messages } = JSON.parse(await readBody(request));
      const { loves, alreadySeen } = JSON.parse(messages.at(-1).content);
      const count = Number(/exactly (\d+)/.exec(messages[0].content)?.[1]);
      const gifts = Array.from({ length: count }, (_, i) => ({
        name: `${loves[0]} gift ${alreadySeen.length + i + 1}`,
        reason: 'Chosen from what they love.',
      }));
      return json(response, 200, {
        success: true,
        result: {
          choices: [{ message: { role: 'assistant', content: JSON.stringify({ gifts }) } }],
        },
      });
    }

    // For the tests: the intention a customer's checkout created.
    if (request.method === 'GET' && url.pathname === '/__intention') {
      const intention = intentions.get(url.searchParams.get('email'));
      return intention ? json(response, 200, intention) : json(response, 404, {});
    }

    if (url.pathname === '/') return json(response, 200, { ok: true });
    return json(response, 404, { error: 'not_found' });
  } catch (error) {
    return json(response, 500, { error: String(error) });
  }
}).listen(PORT, () => {
  process.stdout.write(
    `[e2e] Google, Paymob and Workers AI stand-ins on http://localhost:${String(PORT)}\n`,
  );
});
