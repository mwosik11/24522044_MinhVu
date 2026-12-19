import { defineConfig, devices } from '@playwright/test';

const PORT = 4100;
const BASE_URL = `http://localhost:${PORT}`;

/**
 * E2E runs against the REAL production pairing: the built client served by the hardened
 * Express server (same origin), so CSP / HSTS / CORS / magic-byte checks are what ships.
 * NODE_ENV is deliberately NOT set here: it would leak into `vite build` and ship React's development
 * bundle (+68% JS) to the test. The server then defaults to "development", which only drops
 * upgrade-insecure-requests (that directive would break plain-http localhost).
 * CHROMIUM_EXECUTABLE_PATH lets CI or a sandbox use a system Chrome instead of the downloaded browser.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  timeout: 30_000,
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    ...(process.env.CHROMIUM_EXECUTABLE_PATH
      ? { launchOptions: { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } }
      : {}),
  },
  webServer: {
    command: 'npm run build && npm --prefix ../server run start',
    url: `${BASE_URL}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      PORT: String(PORT),
      SERVE_CLIENT_DIR: '../client/dist',
      CLIENT_ORIGINS: BASE_URL,
      AI_TOKEN_INTERVAL_MS: '8',
    },
  },
});