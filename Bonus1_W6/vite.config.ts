import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The browser always calls same-origin /api; Vite forwards it to Express (dev and preview).
const apiTarget = process.env.API_PROXY_TARGET || 'http://127.0.0.1:4000';
const proxy = { '/api': { target: apiTarget, changeOrigin: true } };

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, proxy },
  preview: { port: 4173, proxy },
  build: {
    rollupOptions: {
      output: {
        // Keep the lazily loaded Firebase SDK out of the main chunk (demo mode never downloads it).
        manualChunks: (id) => (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase') ? 'firebase' : undefined),
      },
    },
  },
});
