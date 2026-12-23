import { defineConfig } from 'vitest/config';

// Live MongoDB replica set (transactions + Change Streams). Skipped unless MONGODB_TEST_URI is set.
export default defineConfig({
  test: { environment: 'node', include: ['tests/integration/**/*.int.test.ts'], fileParallelism: false, testTimeout: 30_000, hookTimeout: 60_000 }
});
