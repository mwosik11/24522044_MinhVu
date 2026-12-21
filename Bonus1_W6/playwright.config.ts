import { defineConfig, devices } from '@playwright/test';

const API_PORT = 4100;
const WEB_PORT = 4173;

/**
 * Real browser, real Express app (in-memory repository), production Vite build served by
 * `vite preview`, which proxies /api like the dev server. Pusher is switched off so the run
 * is deterministic and never touches the shared Pusher app.
 */
export default defineConfig({
  testDir: './e2e',
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    ...(process.env.CHROMIUM_EXECUTABLE_PATH ? { launchOptions: { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } } : {}),
  },
  webServer: [
    {
      command: 'npx tsx server/src/memoryServer.ts',
      url: `http://127.0.0.1:${API_PORT}/health`,
      reuseExistingServer: !process.env.CI,
      env: { PORT: String(API_PORT), ALLOW_DEMO_AUTH: 'true', NODE_ENV: 'test' },
    },
    {
      command: `npx vite build && npx vite preview --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
      env: {
        API_PROXY_TARGET: `http://127.0.0.1:${API_PORT}`,
        VITE_DEMO_MODE: 'true',
        VITE_PUSHER_KEY: '',
        VITE_API_BASE_URL: '',
      },
    },
  ],
});
