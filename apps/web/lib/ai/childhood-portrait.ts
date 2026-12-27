/**
 * The couple as children, side by side: the photograph that opens the story.
 *
 * Generated from each partner's real childhood photo with FLUX.2 [dev] on Cloudflare Workers AI,
 * Black Forest Labs' full (non-distilled) model: more lifelike skin, hair and light, and a closer
 * likeness than the distilled [klein] models. The model takes the two photos as reference
 * images, so the children keep the partners' looks (face, hair, colouring); the likeness is
 * close, not exact. Workers AI's free plan covers 10,000 neurons a day: at DEV_STEPS a portrait
 * costs about 3,750, so roughly 2 a day for free. For more, set EVERLUNE_AI_IMAGE_MODEL to
 * flux-2-klein-9b (about 7 a day) or flux-2-klein-4b (about 85). The models run with zero data
 * retention, so the photos are not kept after the request.
 *
 * Dependency-free on purpose (fetch only), so it runs in a server action or route handler as
 * well as from the command line (scripts/generate-childhood-portrait.mjs). Callers prepare the
 * reference images: the model accepts photos smaller than 512×512.
 *
 * Configuration (server-side only, never exposed to the browser):
 *   CLOUDFLARE_ACCOUNT_ID    the Cloudflare account that runs Workers AI
 *   CLOUDFLARE_API_TOKEN     an API token with the "Workers AI" permission
 *   EVERLUNE_AI_IMAGE_MODEL  optional, defaults to DEFAULT_MODEL
 */

export const DEFAULT_MODEL = '@cf/black-forest-labs/flux-2-dev';

/**
 * Inference steps for FLUX.2 [dev]: 20 is where its detail settles; more costs neurons for
 * little visible gain. The distilled [klein] models run a fixed 4 steps and take no `steps`.
 */
export const DEV_STEPS = 20;

const isDistilled = (model: string) => model.includes('klein');

/** The generated photograph: landscape, two children sitting side by side. */
export const PORTRAIT_SIZE = { width: 1024, height: 768 } as const;

/** Reference photos must be smaller than 512×512 (Workers AI FLUX.2 limit). */
export const REFERENCE_MAX_SIDE = 504;

export interface WorkersAiConfig {
  readonly accountId: string;
  readonly apiToken: string;
  readonly model?: string;
  /** A stand-in for Cloudflare's API in the browser tests. */
  readonly apiBase?: string;
  /** For tests. */
  readonly fetch?: typeof fetch;
}

export interface ReferencePhoto {
  readonly bytes: Uint8Array;
  /** e.g. image/jpeg */
  readonly type: string;
}

export interface PortraitRequest {
  /** The bride as a child (a girl): sits on the left. */
  readonly first: ReferencePhoto;
  /** The groom as a child (a boy): sits on the right. */
  readonly second: ReferencePhoto;
  /** Fixes the result, to regenerate the same image. */
  readonly seed?: number;
}

export interface GeneratedImage {
  readonly bytes: Uint8Array;
  readonly width: number;
  readonly height: number;
}

export class PortraitError extends Error {
  override readonly name = 'PortraitError';
}

/** Reads the configuration from the environment; undefined when Workers AI isn't set up. */
export const workersAiFromEnv = (
  env: Record<string, string | undefined> = process.env,
): WorkersAiConfig | undefined => {
  const accountId = env['CLOUDFLARE_ACCOUNT_ID']?.trim();
  const apiToken = env['CLOUDFLARE_API_TOKEN']?.trim();
  if (!accountId || !apiToken) return undefined;
  const model = env['EVERLUNE_AI_IMAGE_MODEL']?.trim();
  const apiBase = env['EVERLUNE_AI_API_BASE']?.trim();
  return { accountId, apiToken, ...(model ? { model } : {}), ...(apiBase ? { apiBase } : {}) };
};

/**
 * The scene: a candid family-album photograph. Image 0 is the bride as a child and image 1 the
 * groom: the prompt names each by index (as the model expects) and says plainly that one is a
 * girl and the other a boy, which the model otherwise sometimes gets wrong (two boys).
 */
export const childhoodPrompt = (): string =>
  [
    'A candid, photorealistic family photograph of a little girl and a little boy, both about',
    'six years old, sitting side by side on a wooden garden bench, shoulders touching, smiling',
    'warmly. Exactly one girl and one boy.',
    'On the left is the little girl from image 0: she is a girl. Keep her face, eyes, hair,',
    'hairstyle, skin tone and features exactly, and dress her as a girl, in a simple neat dress.',
    'On the right is the little boy from image 1: he is a boy. Keep his face, eyes, hair, skin',
    'tone and features exactly, and dress him as a boy, in a simple neat shirt and trousers.',
    'Both children face the camera, fully visible from head to knees. A sunny garden with soft',
    'blossoms in the background, gentle afternoon light, warm natural colours, shallow depth of',
    'field, shot on a 50mm lens, sharp focus on the faces. Wholesome and natural.',
    'No text, no watermark, no frame.',
  ].join(' ');

const toBlob = (photo: ReferencePhoto) =>
  new Blob([photo.bytes.slice().buffer], { type: photo.type });

/** The multipart form Workers AI expects for FLUX.2 (input_image_0, input_image_1, …). */
export const portraitForm = (request: PortraitRequest, model: string = DEFAULT_MODEL): FormData => {
  const form = new FormData();
  form.append('prompt', childhoodPrompt());
  form.append('input_image_0', toBlob(request.first), 'first.jpg');
  form.append('input_image_1', toBlob(request.second), 'second.jpg');
  form.append('width', String(PORTRAIT_SIZE.width));
  form.append('height', String(PORTRAIT_SIZE.height));
  if (!isDistilled(model)) form.append('steps', String(DEV_STEPS));
  if (request.seed !== undefined) form.append('seed', String(Math.trunc(request.seed)));
  return form;
};

interface WorkersAiResponse {
  readonly success?: boolean;
  readonly result?: { readonly image?: unknown };
  readonly errors?: readonly { readonly message?: string }[];
}

const decodeBase64 = (data: string): Uint8Array => Uint8Array.from(Buffer.from(data, 'base64'));

/** Sends the two childhood photos to Workers AI and returns the generated photograph. */
export const generateChildhoodPortrait = async (
  request: PortraitRequest,
  config: WorkersAiConfig,
): Promise<GeneratedImage> => {
  const model = config.model ?? DEFAULT_MODEL;
  const base = config.apiBase ?? 'https://api.cloudflare.com/client/v4';
  const url = `${base}/accounts/${encodeURIComponent(config.accountId)}/ai/run/${model}`;
  const send = config.fetch ?? fetch;
  let response: Response;
  try {
    response = await send(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.apiToken}` },
      body: portraitForm(request, model),
    });
  } catch (cause) {
    throw new PortraitError('Could not reach Cloudflare Workers AI.', { cause });
  }
  let body: WorkersAiResponse;
  try {
    body = (await response.json()) as WorkersAiResponse;
  } catch {
    throw new PortraitError(`Workers AI answered ${String(response.status)} without JSON.`);
  }
  if (!response.ok || body.success === false) {
    const detail = body.errors
      ?.map((error) => error.message)
      .filter(Boolean)
      .join('; ');
    throw new PortraitError(
      `Workers AI refused the request (${String(response.status)})${detail ? `: ${detail}` : '.'}`,
    );
  }
  const image = body.result?.image;
  if (typeof image !== 'string' || image.length === 0) {
    throw new PortraitError('Workers AI returned no image.');
  }
  return { bytes: decodeBase64(image), ...PORTRAIT_SIZE };
};
