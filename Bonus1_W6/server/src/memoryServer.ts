/**
 * Runs the real Express app with an in-memory repository (same E11000 semantics as the
 * MongoDB unique index). Used by the Playwright E2E suite and for trying the UI without
 * a database: `npm run dev:memory`. Never use it in production — data lives in RAM.
 */
import { createApp } from './app';
import { PostService } from './services/postService';
import { MemoryPostRepository } from './testing/memoryPostRepository';

if (process.env.NODE_ENV === 'production') {
  throw new Error('memoryServer is a development/test tool and refuses to start in production.');
}
process.env.ALLOW_DEMO_AUTH ??= 'true';

const port = Number(process.env.PORT || 4000);
const app = createApp(new PostService(new MemoryPostRepository()));
app.listen(port, () => {
  console.info(`[api] in-memory Bonus1_W6 API on http://localhost:${port} (data is not persisted)`);
});
