import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// HW2 runs on its own ports (client 5174 → API 4100) so it can run side by side with HW1.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      '/api': 'http://localhost:4100',
    },
  },
  preview: {
    port: 4174,
  },
})