/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],
  server: {
    // Express 5 API will run on port 5000 (Exercise 1.2)
    proxy: { '/api': 'http://localhost:5000' },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})