import { unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { uniqueNames, zipFiles } from '@/lib/browser-image';

describe('batch ZIP filenames', () => {
  it('does not reuse a generated name when a source already owns it', () => {
    expect(uniqueNames(['photo.jpg', 'photo.jpg', 'photo-2.jpg', 'photo.jpg'])).toEqual([
      'photo.jpg',
      'photo-3.jpg',
      'photo-2.jpg',
      'photo-4.jpg',
    ]);
  });

  it('preserves every image and its bytes in the downloaded ZIP', async () => {
    const names = ['photo.jpg', 'photo.jpg', 'photo-2.jpg', 'photo.jpg'];
    const zip = await zipFiles(names.map((name, i) => ({ name, blob: new Blob([String(i)]) })));
    const files = unzipSync(new Uint8Array(await zip.arrayBuffer()));
    expect(Object.keys(files)).toEqual(['photo.jpg', 'photo-3.jpg', 'photo-2.jpg', 'photo-4.jpg']);
    expect(Object.values(files).map((bytes) => new TextDecoder().decode(bytes))).toEqual([
      '0',
      '1',
      '2',
      '3',
    ]);
  });
});
