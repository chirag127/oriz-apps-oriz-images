import { defineConfig } from '@playwright/test';
import config from './playwright.config';

const PORT = Number(process.env.E2E_PORT ?? 4393);

export default defineConfig({
  ...config,
  testMatch: 'batch-preview.spec.ts',
  use: { ...config.use, baseURL: `http://127.0.0.1:${PORT}` },
  webServer: {
    command: 'node scripts/serve-batch-fixture.mjs',
    url: `http://127.0.0.1:${PORT}/images/`,
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
