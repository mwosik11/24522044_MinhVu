// [LAB5][Setup] Vite config — proxy /api to Express (port 5001; macOS AirPlay occupies 5000)
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:5001' },
  },
});