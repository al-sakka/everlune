import { describe, expect, it, vi } from 'vitest';
import {
  GIFT_MODEL,
  giftAiFromEnv,
  GiftIdeasError,
  giftMessages,
  type GiftRequest,
  readIdeas,
  suggestGifts,
} from './gift-ideas';

const request: GiftRequest = {
  recipient: 'partner2',
  wish: { interests: ['coffee', 'outdoors'], note: 'Already has an espresso machine' },
  budget: 'small',
  timeZone: 'Africa/Cairo',
  locale: 'en',
  seen: ['Travel mug'],
};
const config = { accountId: 'acct', apiToken: 'secret', model: GIFT_MODEL, apiBase: 'https://ai' };

const list = (...names: string[]) =>
  JSON.stringify({ gifts: names.map((name) => ({ name, reason: `Why ${name}` })) });
const reply = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>(() => Promise.resolve(new Response(JSON.stringify(body), { status })));
const answer = (content: string) => reply({ result: { choices: [{ message: { content } }] } });

describe('gift ideas', () => {
  it('is set up only with an account and a token; blank settings use the defaults', () => {
    expect(giftAiFromEnv({ CLOUDFLARE_ACCOUNT_ID: 'a', CLOUDFLARE_API_TOKEN: ' ' })).toBe(
      undefined,
    );
    expect(
      giftAiFromEnv({
        CLOUDFLARE_ACCOUNT_ID: 'a',
        CLOUDFLARE_API_TOKEN: 't',
        EVERLUNE_AI_TEXT_MODEL: '',
      }),
    ).toMatchObject({ model: GIFT_MODEL, apiBase: 'https://api.cloudflare.com/client/v4' });
  });

  it('tells the model what they love, for whom, in the invitation’s language', () => {
    const [system, user] = giftMessages({ ...request, locale: 'ar' });
    expect(system?.content).toContain('Write in friendly, professional Modern Standard Arabic.');
    expect(JSON.parse(user?.content ?? '')).toMatchObject({
      giftFor: 'the groom',
      loves: ['Coffee & tea', 'Outdoors & camping'],
      note: 'Already has an espresso machine',
      timeZone: 'Africa/Cairo',
      alreadySeen: ['Travel mug'],
    });
  });

  it('keeps well-formed ideas and drops repeats, broken ones and those already seen', () => {
    const content = JSON.stringify({
      gifts: [
        { name: 'Coffee grinder', reason: 'Fresh coffee anywhere.' },
        { name: 'coffee grinder', reason: 'Again.' },
        { name: 'TRAVEL MUG', reason: 'Seen.' },
        { name: 'No reason' },
        { name: 'x'.repeat(200), reason: 'Too long.' },
        'text',
      ],
    });
    expect(readIdeas(content, ['Travel mug'])).toEqual([
      { name: 'Coffee grinder', reason: 'Fresh coffee anywhere.' },
    ]);
    expect(readIdeas('Sure! Here are some gifts', [])).toEqual([]);
  });

  it('asks the model on the account’s endpoint, without thinking', async () => {
    const send = answer(list('A', 'B', 'C', 'D', 'E'));
    expect(await suggestGifts(request, { ...config, fetch: send })).toHaveLength(5);
    const [url, init] = send.mock.calls[0] ?? [];
    expect(url).toBe(`https://ai/accounts/acct/ai/run/${GIFT_MODEL}`);
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer secret');
    expect(JSON.parse(init?.body as string)).toMatchObject({
      chat_template_kwargs: { enable_thinking: false },
    });
  });

  it('writes a longer list when more ideas are asked for', async () => {
    const names = Array.from({ length: 20 }, (_, index) => `Gift ${String(index)}`);
    const send = answer(list(...names));
    const ideas = await suggestGifts({ ...request, count: 15 }, { ...config, fetch: send });
    expect(ideas).toHaveLength(15);
    expect(send.mock.calls[0]?.[1]?.body).toContain('exactly 15');
  });

  it('reports refusals, thin answers and network failures', async () => {
    const fails = (send: typeof fetch) =>
      expect(suggestGifts(request, { ...config, fetch: send })).rejects;
    await fails(reply({ errors: [{ message: 'daily limit' }] }, 429)).toThrow(/429.*daily limit/);
    await fails(answer(list('A', 'B'))).toThrow(GiftIdeasError);
    await fails(reply({ result: {} })).toThrow(GiftIdeasError);
    await fails(vi.fn<typeof fetch>(() => Promise.reject(new Error('down')))).toThrow(
      /Could not reach/,
    );
  });
});
