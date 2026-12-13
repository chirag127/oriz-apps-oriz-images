import { describe, expect, it } from 'vitest';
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
});
