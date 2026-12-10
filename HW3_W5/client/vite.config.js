import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// HW3 runs on its own ports (client 5175 → API 4200) so it can run side by side with HW1 and HW2.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5175,
    proxy: {
      '/api': 'http://localhost:4200',
    },
  },
  preview: {
    port: 4175,
  },
})