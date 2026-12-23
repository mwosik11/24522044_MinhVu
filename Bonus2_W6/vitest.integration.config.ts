import { defineConfig } from 'vitest/config';

// Runs against real PostgreSQL, MongoDB (replica set) and Redis. Each suite is skipped when its URL is unset.
export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/integration/**/*.int.test.ts'],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000
  }
});
