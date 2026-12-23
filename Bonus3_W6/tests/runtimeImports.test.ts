import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

/** Vitest compiles through Vite; this loads the entry modules with Node's real ESM loader, like `npm start`. */
describe('modules load under the real Node ESM loader', () => {
  it('imports the server, agent, preview and comment modules', () => {
    const modules = ['./src/mcp/httpServer.ts', './src/agent/mcpClient.ts', './src/agent/reviewPullRequest.ts', './src/preview/runPreviewAudit.ts', './src/github/postReviewComment.ts'];
    const script = `await Promise.all(${JSON.stringify(modules)}.map((m) => import(m))); console.log('ok'); process.exit(0);`;
    const out = execFileSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', script], { encoding: 'utf8', timeout: 60_000 });
    expect(out).toContain('ok');
  }, 60_000);
});
