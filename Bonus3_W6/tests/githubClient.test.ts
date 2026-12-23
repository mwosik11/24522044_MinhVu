import { describe, expect, it, vi } from 'vitest';
import { GitHubApiError, GitHubClient } from '../src/github/githubClient.js';

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });

describe('read-only GitHub client', () => {
  it('only issues GET requests with the read token and bounds untrusted PR text', async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(init?.method ?? 'GET').toBe('GET');
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer read-token');
      if (String(url).includes('/files')) return json([{ filename: 'a.ts', status: 'modified', additions: 1, deletions: 0, changes: 1, patch: 'x'.repeat(9_000) }, { filename: 'img.png', status: 'added' }]);
      return json({ number: 1, title: 't'.repeat(900), body: 'b'.repeat(20_000), head: { sha: 's', ref: 'h' }, base: { ref: 'main' }, user: { login: 'u' } });
    });
    const client = new GitHubClient('read-token', 'https://api.github.test', fetchImpl as typeof fetch);
    const { pullRequest, files } = await client.getPullRequestContext('o', 'r', 1);
    expect(pullRequest.title).toHaveLength(500);
    expect(pullRequest.bodyTruncated).toBe(true);
    expect(files[0]).toMatchObject({ patchTruncated: true });
    expect(files[0]!.patch).toHaveLength(8_000);
    expect(files[1]).toMatchObject({ patchUnavailable: true });
  });

  it('throws a typed error on API failures', async () => {
    const client = new GitHubClient('t', 'https://api.github.test', (async () => json({ message: 'Not Found' }, 404)) as typeof fetch);
    await expect(client.getPullRequest('o', 'r', 1)).rejects.toBeInstanceOf(GitHubApiError);
  });

  it('keeps only the newest check run per name (re-runs on the same commit)', async () => {
    const runs = [
      { id: 10, name: 'Build, tests and preview audit (no secrets)', status: 'completed', conclusion: 'failure' },
      { id: 12, name: 'Vercel Preview Comments', status: 'completed', conclusion: 'success' },
      { id: 15, name: 'Build, tests and preview audit (no secrets)', status: 'completed', conclusion: 'success' }
    ];
    const client = new GitHubClient('t', 'https://api.github.test', (async () => json({ check_runs: runs })) as typeof fetch);
    const checks = await client.getCheckRuns('o', 'r', 'sha');
    expect(checks).toEqual([
      { name: 'Build, tests and preview audit (no secrets)', status: 'completed', conclusion: 'success', detailsUrl: null },
      { name: 'Vercel Preview Comments', status: 'completed', conclusion: 'success', detailsUrl: null }
    ]);
  });
});
