import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  // Server-side settings from the capstone-root .env (never exposed to the bundle: no VITE_ prefix).
  const env = loadEnv(mode, '../..', '');
  const webPort = Number(env['WEB_PORT'] || 5173);
  const apiPort = Number(env['PORT'] || 4000);
  return {
    plugins: [react()],
    // Read VITE_* values from the capstone-root .env (only VITE_* ever reach the browser bundle).
    envDir: '../..',
    build: { target: 'es2023', sourcemap: 'hidden' },
    // Local dev: same-origin /api proxied to the Express API (no CORS needed). strictPort: a busy port is
    // reported instead of silently moving (Firebase / R2 CORS are configured for a known origin).
    server: { port: webPort, strictPort: true, proxy: { '/api': `http://127.0.0.1:${apiPort}` } },
    preview: { port: 4173, strictPort: true }
  };
});
