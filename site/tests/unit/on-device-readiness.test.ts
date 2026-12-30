import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  pipeline: vi.fn(),
  createWorker: vi.fn(),
  run: vi.fn(),
  recognize: vi.fn(),
}));

vi.mock('@huggingface/transformers', () => ({ pipeline: mocks.pipeline, env: {} }));
vi.mock('tesseract.js', () => ({ createWorker: mocks.createWorker }));

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubGlobal('localStorage', {
    getItem: () => JSON.stringify(['modnet', 'smolvlm-256m', 'tesseract-eng']),
    removeItem: vi.fn(),
  });
  mocks.run.mockResolvedValue([{ generated_text: 'Synthetic description' }]);
  mocks.pipeline.mockResolvedValue(mocks.run);
  mocks.recognize.mockResolvedValue({ data: { text: ' synthetic text ' } });
  mocks.createWorker.mockResolvedValue({ recognize: mocks.recognize, terminate: vi.fn(async () => undefined) });
});

afterEach(() => vi.unstubAllGlobals());

describe('Images on-device readiness after reload', () => {
  it.each(['modnet', 'smolvlm-256m', 'tesseract-eng'] as const)(
    '%s requires a new Download even when legacy marks remain',
    async (id) => {
      // A fresh module instance models a page reload and resets the singleton.
      const { getOnDevice } = await import('@/lib/ai-client');
      const device = getOnDevice();
      const run = () => id === 'modnet'
        ? device.removeBackground('synthetic-image')
        : id === 'smolvlm-256m'
          ? device.describeImage('synthetic-image')
          : device.ocr('synthetic-image', { lang: 'eng' });

      expect(device.isDownloaded(id)).toBe(false);
      await expect(run()).rejects.toThrow(/Download .* first/);
      expect(mocks.pipeline).not.toHaveBeenCalled();
      expect(mocks.createWorker).not.toHaveBeenCalled();

      await device.download(id);
      expect(device.isDownloaded(id)).toBe(true);
      if (id === 'modnet') expect(await run()).toEqual([{ generated_text: 'Synthetic description' }]);
      else if (id === 'smolvlm-256m') expect(await run()).toBe('Synthetic description');
      else expect(await run()).toBe('synthetic text');

      vi.resetModules();
      const reloaded = (await import('@/lib/ai-client')).getOnDevice();
      expect(reloaded.isDownloaded(id)).toBe(false);
      const retry = id === 'modnet'
        ? reloaded.removeBackground('synthetic-image')
        : id === 'smolvlm-256m'
          ? reloaded.describeImage('synthetic-image')
          : reloaded.ocr('synthetic-image', { lang: 'eng' });
      await expect(retry).rejects.toThrow(/Download .* first/);
      expect(id === 'tesseract-eng' ? mocks.createWorker : mocks.pipeline).toHaveBeenCalledTimes(1);
      await reloaded.download(id);
      expect(reloaded.isDownloaded(id)).toBe(true);
      expect(id === 'tesseract-eng' ? mocks.createWorker : mocks.pipeline).toHaveBeenCalledTimes(2);
      reloaded.forget(id);
      expect(reloaded.isDownloaded(id)).toBe(false);
      const forgotten = id === 'modnet'
        ? reloaded.removeBackground('synthetic-image')
        : id === 'smolvlm-256m'
          ? reloaded.describeImage('synthetic-image')
          : reloaded.ocr('synthetic-image', { lang: 'eng' });
      await expect(forgotten).rejects.toThrow(/Download .* first/);
      expect(id === 'tesseract-eng' ? mocks.createWorker : mocks.pipeline).toHaveBeenCalledTimes(2);
    },
  );

  it('requires another explicit Download after a failed model load', async () => {
    mocks.pipeline.mockRejectedValueOnce(new Error('synthetic cache miss'));
    const { getOnDevice } = await import('@/lib/ai-client');
    const device = getOnDevice();
    await expect(device.download('modnet')).rejects.toThrow('synthetic cache miss');
    expect(device.isDownloaded('modnet')).toBe(false);
    await expect(device.removeBackground('synthetic-image')).rejects.toThrow(/Download .* first/);
    expect(mocks.pipeline).toHaveBeenCalledTimes(1);
    await device.download('modnet');
    expect(await device.removeBackground('synthetic-image')).toEqual([{ generated_text: 'Synthetic description' }]);
    expect(mocks.pipeline).toHaveBeenCalledTimes(2);
  });
});
