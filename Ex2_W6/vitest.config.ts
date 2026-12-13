import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // stdio/http tests spawn real servers
    testTimeout: 20_000,
  },
})