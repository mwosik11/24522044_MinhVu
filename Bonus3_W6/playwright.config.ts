import { defineConfig } from '@playwright/test';

/** E2E: the real preview audit against the bundled preview app and a deliberately broken fixture. */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 60_000,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { headless: true, trace: 'retain-on-failure' },
  webServer: [
    { command: 'node scripts/serve-preview.mjs', url: 'http://127.0.0.1:4173', env: { PREVIEW_PORT: '4173' }, reuseExistingServer: !process.env.CI },
    { command: 'node scripts/serve-preview.mjs', url: 'http://127.0.0.1:4174', env: { PREVIEW_PORT: '4174', PREVIEW_ROOT: 'tests/fixtures/bad-preview' }, reuseExistingServer: !process.env.CI },
  ],
});
