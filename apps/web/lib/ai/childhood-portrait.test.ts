import { describe, expect, it, vi } from 'vitest';
import {
  childhoodPrompt,
  DEFAULT_MODEL,
  DEV_STEPS,
  generateChildhoodPortrait,
  PORTRAIT_SIZE,
  PortraitError,
  portraitForm,
  workersAiFromEnv,
} from './childhood-portrait';

const photo = (byte: number) => ({ bytes: new Uint8Array([byte, byte, byte]), type: 'image/jpeg' });
const request = { first: photo(1), second: photo(2) };
const config = { accountId: 'acct', apiToken: 'secret' };

const answer = (body: unknown, status = 200) =>
  vi.fn<typeof fetch>(() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
    ),
  );

describe('childhood portrait', () => {
  it('reads Workers AI settings from the environment, only when complete', () => {
    expect(workersAiFromEnv({})).toBeUndefined();
    expect(workersAiFromEnv({ CLOUDFLARE_ACCOUNT_ID: 'a' })).toBeUndefined();
    expect(workersAiFromEnv({ CLOUDFLARE_ACCOUNT_ID: ' a ', CLOUDFLARE_API_TOKEN: 't' })).toEqual({
      accountId: 'a',
      apiToken: 't',
    });
    expect(
      workersAiFromEnv({
        CLOUDFLARE_ACCOUNT_ID: 'a',
        CLOUDFLARE_API_TOKEN: 't',
        EVERLUNE_AI_IMAGE_MODEL: '@cf/black-forest-labs/flux-2-klein-4b',
      })?.model,
    ).toBe('@cf/black-forest-labs/flux-2-klein-4b');
  });

  it('asks for both children by reference image, side by side, photorealistic', () => {
    const prompt = childhoodPrompt();
    expect(prompt).toContain('image 0');
    expect(prompt).toContain('image 1');
    expect(prompt).toMatch(/photorealistic/i);
    expect(prompt).toMatch(/side by side/i);
    // One girl (the bride, image 0) and one boy (the groom, image 1), never two boys.
    expect(prompt).toMatch(/little girl from image 0/);
    expect(prompt).toMatch(/little boy from image 1/);
    expect(prompt).toMatch(/exactly one girl and one boy/i);
  });

  it('builds the FLUX.2 multipart form', async () => {
    const form = portraitForm({ ...request, seed: 42.7 });
    expect(form.get('prompt')).toBe(childhoodPrompt());
    expect(form.get('width')).toBe(String(PORTRAIT_SIZE.width));
    expect(form.get('height')).toBe(String(PORTRAIT_SIZE.height));
    expect(form.get('seed')).toBe('42');
    const first = form.get('input_image_0');
    const second = form.get('input_image_1');
    if (!(first instanceof Blob) || !(second instanceof Blob)) throw new Error('images missing');
    expect([...new Uint8Array(await first.arrayBuffer())]).toEqual([1, 1, 1]);
    expect([...new Uint8Array(await second.arrayBuffer())]).toEqual([2, 2, 2]);
    expect(portraitForm(request).has('seed')).toBe(false);
  });

  it('sets the step count for FLUX.2 [dev] only: the distilled klein models fix their own', () => {
    expect(portraitForm(request).get('steps')).toBe(String(DEV_STEPS));
    expect(portraitForm(request, '@cf/black-forest-labs/flux-2-klein-9b').has('steps')).toBe(false);
  });

  it('posts to the account’s model endpoint and decodes the image', async () => {
    const send = answer({
      success: true,
      result: { image: Buffer.from('png!').toString('base64') },
    });
    const image = await generateChildhoodPortrait(request, { ...config, fetch: send });
    expect(new TextDecoder().decode(image.bytes)).toBe('png!');
    expect(image).toMatchObject(PORTRAIT_SIZE);
    const [url, init] = send.mock.calls[0] ?? [];
    expect(url).toBe(`https://api.cloudflare.com/client/v4/accounts/acct/ai/run/${DEFAULT_MODEL}`);
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({ Authorization: 'Bearer secret' });
    expect(init?.body).toBeInstanceOf(FormData);
  });

  it('reports refusals, missing images and network failures clearly', async () => {
    await expect(
      generateChildhoodPortrait(request, {
        ...config,
        fetch: answer({ success: false, errors: [{ message: 'daily free allocation used' }] }, 429),
      }),
    ).rejects.toThrow(/429.*daily free allocation used/);
    await expect(
      generateChildhoodPortrait(request, {
        ...config,
        fetch: answer({ success: true, result: {} }),
      }),
    ).rejects.toThrow(PortraitError);
    await expect(
      generateChildhoodPortrait(request, {
        ...config,
        fetch: vi.fn<typeof fetch>(() => Promise.reject(new Error('offline'))),
      }),
    ).rejects.toThrow(/Could not reach/);
  });
});
