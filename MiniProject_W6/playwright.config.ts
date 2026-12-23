import { defineConfig, devices } from '@playwright/test';

/**
 * E2E + accessibility suite against the e2e build of apps/web (fixed test identity) and a
 * contract-shaped mock API. CHROMIUM_EXECUTABLE_PATH lets CI or a laptop reuse an installed Chrome.
 */
const executablePath = process.env['CHROMIUM_EXECUTABLE_PATH'];

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env['CI'] ? 1 : 0,
  reporter: process.env['CI'] ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    ...(executablePath ? { launchOptions: { executablePath } } : {})
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /a11y\.spec\.ts/ }
  ],
  webServer: [
    { command: 'node tests/mock-api/server.mjs', url: 'http://127.0.0.1:4010/api/health', reuseExistingServer: !process.env['CI'] },
    {
      command: 'npm run build:e2e -w apps/web && npm run preview -w apps/web -- --outDir dist-e2e --port 4173 --strictPort --host 127.0.0.1 --bypass-lock',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: !process.env['CI'],
      timeout: 120_000,
      // Blank values override a developer's .env: E2E never talks to Pusher or Sentry.
      env: { VITE_API_BASE_URL: 'http://127.0.0.1:4010', VITE_PUSHER_KEY: '', VITE_SENTRY_DSN: '' }
    }
  ]
});
