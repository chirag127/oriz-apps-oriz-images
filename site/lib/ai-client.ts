'use client';
// Shared client-side AI & on-device singletons backed by @chirag127/oriz-ai and @chirag127/oriz-ai-settings.
// No servers of our own; reads the shared localStorage settings written by oriz.in/settings/.

import { type AiSettingsStore, createAiSettingsStore, createSettingsClient } from '@chirag127/oriz-ai-settings';
import {
  type AiClient,
  createOnDevice,
  type OnDevice,
  type TesseractModule,
  type TransformersModule,
} from '@chirag127/oriz-ai';
import { BASE_PATH } from './seo';

let storeSingleton: AiSettingsStore | null = null;
let clientSingleton: (AiClient & { dispose(): void }) | null = null;
let onDeviceSingleton: OnDevice | null = null;

export function getAiSettingsStore(): AiSettingsStore {
  if (!storeSingleton) {
    storeSingleton = createAiSettingsStore();
  }
  return storeSingleton;
}

export function getAiClient(): AiClient {
  if (!clientSingleton) {
    clientSingleton = createSettingsClient(getAiSettingsStore());
  }
  return clientSingleton;
}

export function getOnDevice(): OnDevice {
  if (!onDeviceSingleton) {
    onDeviceSingleton = createOnDevice({
      transformers: async () => (await import('@huggingface/transformers')) as unknown as TransformersModule,
      tesseract: async () => {
        const mod = await import('tesseract.js');
        return {
          createWorker: (lang: string, oem?: number) =>
            mod.createWorker(lang, oem, {
              workerPath: `${BASE_PATH}/wasm/tesseract/worker.min.js`,
              corePath: `${BASE_PATH}/wasm/tesseract`,
            }),
        } as unknown as TesseractModule;
      },
    });
  }
  return onDeviceSingleton;
}

/** Try Chrome's built-in Prompt API (LanguageModel) with image input when available on desktop Chrome. */
export async function tryChromeImagePrompt(imageBlob: Blob, prompt: string): Promise<string | null> {
  const G = globalThis as unknown as {
    LanguageModel?: {
      availability?: (opts?: Record<string, unknown>) => Promise<string>;
      create?: (opts?: Record<string, unknown>) => Promise<{
        prompt: (input: unknown) => Promise<string>;
        destroy?: () => void;
      }>;
    };
  };
  const api = G.LanguageModel;
  if (!api?.availability || !api.create) return null;
  try {
    const status = await api.availability({ expectedInputs: [{ type: 'image' }, { type: 'text' }] });
    if (status !== 'available') return null;
    const session = await api.create({ expectedInputs: [{ type: 'image' }, { type: 'text' }] });
    try {
      const reply = await session.prompt([
        {
          role: 'user',
          content: [
            { type: 'text', value: prompt },
            { type: 'image', value: imageBlob },
          ],
        },
      ]);
      return typeof reply === 'string' && reply.trim() ? reply.trim() : null;
    } finally {
      session.destroy?.();
    }
  } catch {
    return null;
  }
}
