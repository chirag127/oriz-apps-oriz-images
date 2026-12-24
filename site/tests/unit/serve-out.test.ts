/// <reference lib="es2024.promise" />
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { get } from 'node:http';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

async function withServer(check: (port: number) => Promise<void>) {
  const parent = resolve('test-results');
  mkdirSync(parent, { recursive: true });
  const fixture = mkdtempSync(join(parent, 'serve-out-'));
  const root = join(fixture, 'out');
  mkdirSync(root);
  mkdirSync(`${root}-sibling`);
  writeFileSync(join(root, 'index.html'), 'home');
  writeFileSync(join(root, '404.html'), 'not found');
  writeFileSync(join(`${root}-sibling`, 'synthetic.txt'), 'outside export');
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const address = reservation.address();
  if (!address || typeof address === 'string') throw new Error('No fixture port');
  const portNumber = address.port;
  const closed = Promise.withResolvers<void>();
  reservation.close(() => closed.resolve());
  await closed.promise;
  const child = spawn(process.execPath, ['scripts/serve-out.ts', root, String(portNumber)], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stderr = '';
  child.stderr.on('data', (data) => {
    stderr += String(data);
  });
  try {
    const listening = Promise.withResolvers<number>();
    child.once('error', listening.reject);
    child.once('exit', () => listening.reject(new Error(stderr || 'Server exited before listening')));
    child.stdout.on('data', (data) => {
      const match = /127\.0\.0\.1:(\d+)/.exec(String(data));
      if (match) listening.resolve(Number(match[1]));
    });
    const port = await listening.promise;
    await check(port);
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
    rmSync(fixture, { recursive: true, force: true });
  }
}

function request(port: number, path: string): Promise<{ status: number; body: string }> {
  const pending = Promise.withResolvers<{ status: number; body: string }>();
  get({ host: '127.0.0.1', port, path }, (response) => {
    let body = '';
    response.on('data', (data) => {
      body += String(data);
    });
    response.on('end', () => pending.resolve({ status: response.statusCode ?? 0, body }));
  }).on('error', pending.reject);
  return pending.promise;
}

describe('static preview request boundaries', () => {
  it('rejects malformed URL escapes without stopping subsequent requests', async () => {
    await withServer(async (port) => {
      expect((await request(port, '/images/%ZZ')).status).toBe(400);
      expect(await request(port, '/images/')).toEqual({ status: 200, body: 'home' });
    });
  });

  it('does not expose a prefix-sharing sibling outside the export', async () => {
    await withServer(async (port) => {
      const response = await request(port, '/images/..%2fout-sibling%2fsynthetic.txt');
      expect(response.status).toBe(400);
      expect(response.body).not.toContain('outside export');
    });
  });
});
