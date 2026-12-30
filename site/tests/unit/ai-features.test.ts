import { PROVIDERS } from '@chirag127/oriz-ai';
import { createAiSettingsStore, createSettingsClient } from '@chirag127/oriz-ai-settings';
import { describe, expect, it, vi } from 'vitest';
import { AI_FEATURES, privacyForFeature } from '@/lib/ai-features';

describe('AI features', () => {
  it('sets a no-log floor on every feature that handles photos or QR details', () => {
    const floors = Object.fromEntries(AI_FEATURES.map((f) => [f.id, f.floor]));
    expect(floors).toEqual({ 'alt-text': 'no-log', 'qr-fill': 'no-log', 'image-prompt': undefined });
  });

  it('never goes looser than the floor, but follows a stricter user choice', () => {
    const settings = { featurePrivacy: { 'qr-fill': 'any', 'image-prompt': 'local' } as const };
    expect(privacyForFeature(settings, 'qr-fill')).toBe('no-log');
    expect(privacyForFeature(settings, 'alt-text')).toBe('no-log');
    expect(privacyForFeature(settings, 'image-prompt')).toBe('local');
    expect(privacyForFeature({ featurePrivacy: {} }, 'image-prompt')).toBe('any');
  });

  it('uses feature ids the settings store accepts', () => {
    for (const f of AI_FEATURES) expect(f.id).toMatch(/^[\w.-]{1,64}$/);
  });

  it.each(['alt-text', 'qr-fill'] as const)(
    '%s never sends sensitive input to an unclassified provider or remote Ollama',
    async (feature) => {
      const fetch = vi.fn<typeof globalThis.fetch>();
      const store = createAiSettingsStore({ storage: null });
      const disabled = Object.fromEntries(PROVIDERS.map(({ id }) => [id, false]));
      store.update({
        enabled: { ...disabled, pollinations: true, gemini: true, ollama: true },
        keys: { gemini: 'synthetic-key' },
        ollamaUrl: 'https://remote.example.invalid',
        models: { ollama: 'synthetic-model' },
      });
      const client = createSettingsClient(store, { fetch, storage: null });
      try {
        const content = feature === 'alt-text'
          ? [{ type: 'text' as const, text: 'Describe this synthetic image' },
             { type: 'image_url' as const, image_url: { url: 'data:image/png;base64,c3ludGhldGlj' } }]
          : 'Synthetic Wi-Fi password: example-only';
        const stream = client.chat({
          privacy: privacyForFeature(store.get(), feature),
          messages: [{ role: 'user', content }],
        });
        await expect(stream.text).rejects.toThrow();
        expect(fetch).not.toHaveBeenCalled();
      } finally {
        client.dispose();
      }
    },
  );
});
