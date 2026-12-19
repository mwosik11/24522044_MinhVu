import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const api = { '/api': { target: 'http://localhost:4000', changeOrigin: false } };

export default defineConfig({
  plugins: [react()],
  build: {
    target: 'es2023',
    sourcemap: 'hidden',
    // CSP forbids inline script/style: never inline assets as data: URIs into JS/CSS
    assetsInlineLimit: 0,
  },
  server: { port: 5173, strictPort: true, proxy: api },
  preview: { port: 4173, strictPort: true, proxy: api },
});