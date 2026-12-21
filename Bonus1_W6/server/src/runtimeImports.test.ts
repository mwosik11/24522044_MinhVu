import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

/**
 * Vitest compiles modules through Vite, which tolerates named imports that Node's real ESM
 * loader rejects (e.g. `import { models } from 'mongoose'` crashed `npm run dev` while every
 * unit test passed). This test loads the server modules exactly like `tsx server/src/index.ts`.
 */
describe('server modules load under the real Node ESM loader', () => {
  it('imports every runtime module without a SyntaxError', () => {
    const modules = [
      './server/src/models/Post.ts',
      './server/src/services/mongoosePostRepository.ts',
      './server/src/middleware/auth.ts',
      './server/src/realtime/pusher.ts',
      './server/src/app.ts',
    ];
    const script = `await Promise.all(${JSON.stringify(modules)}.map((m) => import(m))); console.log('ok'); process.exit(0);`;
    const output = execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', script], {
      encoding: 'utf8',
      env: { ...process.env, NODE_ENV: 'test' },
      timeout: 60_000,
    });
    expect(output).toContain('ok');
  }, 60_000);
});
