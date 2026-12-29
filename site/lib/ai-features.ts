// The AI features of Oriz Images and their privacy floors. Pure: no browser APIs.
// A floor is the loosest level a feature allows. The user can only make it stricter in Settings.
import { type AiFeature, type AiSettings, privacyFor } from '@chirag127/oriz-ai-settings';
import type { Privacy } from '@chirag127/oriz-ai';

export type AiFeatureId = 'alt-text' | 'qr-fill' | 'image-prompt';

export const AI_FEATURES: readonly (AiFeature & { readonly id: AiFeatureId })[] = [
  // Sends the user's photo (or text written from it): skip services that may log prompts.
  { id: 'alt-text', label: 'Alt text for your image (Oriz Images)', floor: 'no-log' },
  // Descriptions can hold Wi-Fi passwords, UPI IDs, phone numbers and emails.
  { id: 'qr-fill', label: 'Fill a QR code from a description (Oriz Images)', floor: 'no-log' },
  // A creative prompt for a public image generator. No personal data.
  { id: 'image-prompt', label: 'Improve an image prompt (Oriz Images)' },
];

export function featureFloor(id: AiFeatureId): Privacy | undefined {
  return AI_FEATURES.find((f) => f.id === id)?.floor;
}

/** The privacy level for one request: the user's choice for the feature, never looser than the app floor. */
export function privacyForFeature(settings: Pick<AiSettings, 'featurePrivacy'>, id: AiFeatureId): Privacy {
  return privacyFor(settings, id, featureFloor(id));
}
