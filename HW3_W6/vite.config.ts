import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    // GitHub Pages serves from /<repo>/; Vercel/Netlify/Cloudflare from "/"
    base: env.VITE_BASE_PATH || '/',
    plugins: [react()],
    build: {
      target: 'es2023',
      // Hidden source maps: uploadable to Sentry, never referenced by the shipped bundle
      sourcemap: 'hidden',
    },
    server: { port: 5173, strictPort: true },
    preview: { port: 4173, strictPort: true },
  };
});