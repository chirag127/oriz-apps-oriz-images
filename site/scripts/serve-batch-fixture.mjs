// Runs the actual batch tools without rebuilding unrelated Next.js pages.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const vitestRequire = createRequire(require.resolve('vitest/package.json'));
const { createServer } = await import(pathToFileURL(vitestRequire.resolve('vite')).href);
const port = Number(process.env.E2E_PORT ?? 4393);
const server = await createServer({
  configFile: false,
  root: process.cwd(),
  resolve: { alias: [
    { find: '@/lib/ai-client', replacement: `${process.cwd()}/tests/e2e/model-ai-client-fixture.ts` },
    { find: '@', replacement: process.cwd() },
  ] },
  server: { host: '127.0.0.1', port, strictPort: true },
  plugins: [{
    name: 'batch-tool-fixture',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!/^\/images\/(compress|convert|resize|background-remove|ocr)?\/?$/.test(req.url ?? '')) return next();
        const html = await server.transformIndexHtml(req.url, '<!doctype html><html lang="en"><head><title>Batch tool fixture</title></head><body><div id="root"></div><script type="module" src="/tests/e2e/batch-fixture.tsx"></script></body></html>');
        res.setHeader('content-type', 'text/html');
        res.end(html);
      });
    },
  }],
});
await server.listen();
console.log(`Batch tools at http://127.0.0.1:${port}/images/`);
