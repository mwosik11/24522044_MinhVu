import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    // jsdom gives component tests a DOM; pure domain tests run fine in it too
    environment: 'jsdom',
    include: ['tests/**/*.test.{ts,tsx}'],
    // Playwright specs live in e2e/ and must never be picked up by Vitest
    exclude: ['e2e/**', 'node_modules/**'],
    restoreMocks: true,
    unstubGlobals: true,
  },
})