// Keyless Pollinations image URL builder. Pure, unit-tested. The safety filter is always on.

export const POLLINATIONS_IMAGE_BASE = 'https://image.pollinations.ai/prompt/';

export const IMAGE_SIZES: readonly {
  readonly id: string;
  readonly label: string;
  readonly w: number;
  readonly h: number;
}[] = [
  { id: 'square', label: 'Square 1:1', w: 768, h: 768 },
  { id: 'landscape', label: 'Landscape 16:9', w: 1024, h: 576 },
  { id: 'portrait', label: 'Portrait 9:16', w: 576, h: 1024 },
];

export const MAX_PROMPT_CHARS = 600;

export function cleanPrompt(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, MAX_PROMPT_CHARS);
}

export function pollinationsImageUrl(params: {
  readonly prompt: string;
  readonly width: number;
  readonly height: number;
  readonly seed: number;
}): string {
  const prompt = cleanPrompt(params.prompt);
  if (!prompt) throw new Error('Write a prompt first.');
  const q = new URLSearchParams({
    width: String(Math.round(params.width)),
    height: String(Math.round(params.height)),
    seed: String(Math.max(0, Math.round(params.seed))),
    safe: 'true',
  });
  return `${POLLINATIONS_IMAGE_BASE}${encodeURIComponent(prompt)}?${q.toString()}`;
}

/** A plain-English message for a failed image request. */
export function imageErrorMessage(status: number): string {
  if (status === 402 || status === 429) {
    return 'The free image service is busy for your network. Wait about a minute, or change the seed, then try again.';
  }
  if (status >= 500) return 'The image service had an error. Try again in a moment.';
  return `The image service answered with status ${status}.`;
}
