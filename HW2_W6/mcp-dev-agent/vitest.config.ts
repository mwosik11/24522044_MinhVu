import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    restoreMocks: true,
    // Browser + child-process tests need more than the 5 s default
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});