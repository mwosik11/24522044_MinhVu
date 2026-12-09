import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Dev: every /api/* request is proxied to Express (port 4000), so no CORS is needed in development.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': 'http://localhost:4000',
    },
  },
})