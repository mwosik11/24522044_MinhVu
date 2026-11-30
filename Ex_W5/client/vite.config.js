// [LAB5][Setup] Vite config — proxy /api sang Express (cổng 5000) để client gọi đường dẫn tương đối
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:5000' },
  },
});