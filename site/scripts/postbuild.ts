// Post-build checks for Next.js 16 static export mounted at /images (wrangler assets.base_path):
// 1. Flattens Next.js 16 nested RSC segment prefetch folders (__next.slug/__PAGE__.txt -> __next.slug.__PAGE__.txt)
//    so static Workers assets serve client-router prefetches without rewrites.
// 2. Fails if the output file count exceeds 19,000 (Cloudflare Workers Free cap is 20,000).
// 3. Checks that HTML pages reference /images/_next/ (never unprefixed /_next/).
import { existsSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const MAX_FILES = 19_000;
const out = resolve(process.cwd(), 'out');

if (!existsSync(out)) {
  console.error('Missing out/. Run next build first.');
  process.exit(1);
}

function flattenSegments(dir: string): number {
  let moved = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (!entry.isDirectory()) continue;
    if (entry.name.startsWith('__next.')) {
      const walk = (current: string, prefix: string): void => {
        for (const child of readdirSync(current, { withFileTypes: true })) {
          const childPath = join(current, child.name);
          const name = `${prefix}.${child.name}`;
          if (child.isDirectory()) walk(childPath, name);
          else {
            renameSync(childPath, join(dir, name));
            moved += 1;
          }
        }
      };
      walk(full, entry.name);
      rmSync(full, { recursive: true, force: true });
    } else if (entry.name !== '_next' && entry.name !== 'wasm') {
      moved += flattenSegments(full);
    }
  }
  return moved;
}

function walkFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walkFiles(full) : [full];
  });
}

const flattened = flattenSegments(out);
const allFiles = walkFiles(out);

if (allFiles.length > MAX_FILES) {
  console.error(`Output has ${allFiles.length} files, over the ${MAX_FILES}-file limit.`);
  process.exit(1);
}

const htmlFiles = allFiles.filter((file) => file.endsWith('.html'));
const unprefixed = htmlFiles.filter((file) => /(?:src|href)="\/_next\//.test(readFileSync(file, 'utf8')));
if (unprefixed.length > 0) {
  console.error(`Unprefixed /_next/ URLs in: ${unprefixed.join(', ')}`);
  process.exit(1);
}

console.log(
  `postbuild: flattened ${flattened} RSC segment files; ${allFiles.length} output files (limit ${MAX_FILES}); all assets prefixed /images/_next/.`,
);
