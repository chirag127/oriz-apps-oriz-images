// Static server for out/ mounted under /images (matching wrangler assets.base_path "/images",
// html_handling "auto-trailing-slash", and not_found_handling "404-page").
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer, type ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const root = resolve(process.cwd(), process.argv[2] ?? 'out');
const port = Number(process.argv[3] ?? process.env.PORT ?? 4323);
const BASE_PATH = '/images';

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
  '.map': 'application/json',
};

function isFile(path: string): boolean {
  return existsSync(path) && statSync(path).isFile();
}

function send(res: ServerResponse, path: string, status = 200): void {
  res.writeHead(status, {
    'content-type': TYPES[extname(path)] ?? 'application/octet-stream',
  });
  createReadStream(path).pipe(res);
}

if (!existsSync(root)) {
  console.error(`Missing ${root}. Run pnpm build first.`);
  process.exit(1);
}

createServer((req, res) => {
  let url: URL;
  let rawPath: string;
  try {
    url = new URL(req.url ?? '/', 'http://localhost');
    rawPath = decodeURIComponent(url.pathname);
  } catch {
    res.writeHead(400).end('Bad path');
    return;
  }

  if (rawPath === '/' || rawPath === BASE_PATH) {
    res.writeHead(307, { location: `${BASE_PATH}/${url.search}` }).end();
    return;
  }

  if (!rawPath.startsWith(`${BASE_PATH}/`)) {
    send(res, join(root, '404.html'), 404);
    return;
  }

  const relPath = rawPath.slice(BASE_PATH.length);
  const target = normalize(join(root, relPath));
  if (target !== root && !target.startsWith(`${root}${sep}`)) {
    res.writeHead(400).end('Bad path');
    return;
  }
  if (relPath.endsWith('/') && isFile(join(target, 'index.html'))) {
    send(res, join(target, 'index.html'));
    return;
  }
  if (isFile(target)) {
    send(res, target);
    return;
  }
  if (!relPath.endsWith('/') && isFile(join(target, 'index.html'))) {
    res.writeHead(307, { location: `${rawPath}/${url.search}` }).end();
    return;
  }
  if (isFile(`${target}.html`)) {
    send(res, `${target}.html`);
    return;
  }
  send(res, join(root, '404.html'), 404);
}).listen(port, '127.0.0.1', () => {
  console.log(`Serving ${root} at http://127.0.0.1:${port}${BASE_PATH}/`);
});
