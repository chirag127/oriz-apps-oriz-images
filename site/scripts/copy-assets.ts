// Copies same-origin WASM and worker assets into public/wasm/ before each build so QR scanning,
// AVIF encoding and Tesseract OCR workers never depend on a third-party CDN.
// public/wasm/ is gitignored. Every file stays well below the 25 MiB Cloudflare Workers asset cap.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = process.cwd();
const target = resolve(root, 'public', 'wasm');

function findInPnpm(prefix: string, subpath: string): string | null {
  const pnpmDir = resolve(root, 'node_modules', '.pnpm');
  if (!existsSync(pnpmDir)) return null;
  for (const entry of readdirSync(pnpmDir)) {
    if (!entry.startsWith(prefix)) continue;
    const candidate = join(pnpmDir, entry, 'node_modules', subpath);
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

const zxingWasm = findInPnpm('zxing-wasm@', join('zxing-wasm', 'dist', 'reader', 'zxing_reader.wasm'));
const avifWasm = resolve(root, 'node_modules', '@jsquash', 'avif', 'codec', 'enc', 'avif_enc.wasm');
const tesseractWorker = resolve(root, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js');
const tesseractWorkerNotices = resolve(root, 'node_modules', 'tesseract.js', 'dist', 'worker.min.js.LICENSE.txt');
const tesseractCoreDir = findInPnpm('tesseract.js-core@', 'tesseract.js-core');
const zxingLicense = findInPnpm('zxing-wasm@', join('zxing-wasm', 'LICENSE'));
const licenses = [
  [zxingLicense, 'zxing-wasm-LICENSE.txt'],
  [resolve(root, 'node_modules', '@jsquash', 'avif', 'LICENSE'), 'jsquash-avif-LICENSE.txt'],
  [resolve(root, 'node_modules', 'tesseract.js', 'LICENSE.md'), 'tesseract-js-LICENSE.txt'],
  [tesseractCoreDir && join(tesseractCoreDir, 'LICENSE'), 'tesseract-core-LICENSE.txt'],
  [resolve(root, 'node_modules', 'heic-to', 'LICENSE'), 'heic-to-LICENSE.txt'],
] as const;

for (const [label, file] of [
  ['zxing_reader.wasm', zxingWasm],
  ['avif_enc.wasm', avifWasm],
  ['tesseract worker.min.js', tesseractWorker],
  ['tesseract worker notices', tesseractWorkerNotices],
  ['tesseract.js-core', tesseractCoreDir],
  ...licenses.map(([file, label]) => [label, file] as const),
] as const) {
  if (!file || !existsSync(file)) {
    console.error(`Missing ${label}. Run pnpm install first.`);
    process.exit(1);
  }
}

rmSync(target, { recursive: true, force: true });
mkdirSync(join(target, 'tesseract'), { recursive: true });
mkdirSync(join(target, 'licenses'), { recursive: true });
for (const [file, name] of licenses) cpSync(file as string, join(target, 'licenses', name));

cpSync(zxingWasm as string, join(target, 'zxing_reader.wasm'));
cpSync(avifWasm, join(target, 'avif_enc.wasm'));
cpSync(tesseractWorker, join(target, 'tesseract', 'worker.min.js'));
cpSync(tesseractWorkerNotices, join(target, 'tesseract', 'worker.min.js.LICENSE.txt'));

const coreFiles = [
  'tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js',
];
for (const file of coreFiles) {
  cpSync(join(tesseractCoreDir as string, file), join(target, 'tesseract', file));
}

console.log('Copied zxing_reader.wasm, avif_enc.wasm and tesseract worker/core to public/wasm/');
