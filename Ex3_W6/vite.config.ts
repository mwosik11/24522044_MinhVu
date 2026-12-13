import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  preview: {
    // Playwright and CI talk to the production build on a fixed port
    port: 4173,
    strictPort: true,
  },
})