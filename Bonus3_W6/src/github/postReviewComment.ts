import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { REVIEW_MARKER } from '../review/renderMarkdown.js';

export interface PostCommentOptions {
  token: string;
  repository: string; // owner/repo
  pullNumber: number;
  body: string;
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Publishes the review as ONE sticky PR comment (created once, then edited). This runs in a
 * separate job whose only write scope is `pull-requests: write`; it never approves, requests
 * changes, pushes or merges — the human maintainer stays the decision maker.
 */
export async function upsertReviewComment(options: PostCommentOptions): Promise<{ action: 'created' | 'updated'; id: number }> {
  if (!options.body.startsWith(REVIEW_MARKER)) throw new Error('Refusing to post a body without the review marker.');
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(options.repository)) throw new Error('Invalid repository name.');
  const api = (options.apiBaseUrl ?? 'https://api.github.com').replace(/\/$/, '');
  const doFetch = options.fetchImpl ?? fetch;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${options.token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'uit-s3t-bonus3-pr-reviewer',
  };
  const base = `${api}/repos/${options.repository}/issues/${options.pullNumber}/comments`;
  const body = options.body.slice(0, 65_000); // GitHub comment limit is 65,536 characters

  for (let page = 1; page <= 10; page += 1) {
    const res = await doFetch(`${base}?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub API ${res.status} while listing comments`);
    const comments = (await res.json()) as Array<{ id: number; body?: string; user?: { type?: string } }>;
    const existing = comments.find((c) => c.user?.type === 'Bot' && c.body?.startsWith(REVIEW_MARKER));
    if (existing) {
      const update = await doFetch(`${api}/repos/${options.repository}/issues/comments/${existing.id}`, {
        method: 'PATCH', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ body }),
      });
      if (!update.ok) throw new Error(`GitHub API ${update.status} while updating the review comment`);
      return { action: 'updated', id: existing.id };
    }
    if (comments.length < 100) break;
  }
  const created = await doFetch(base, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ body }) });
  if (!created.ok) throw new Error(`GitHub API ${created.status} while creating the review comment`);
  return { action: 'created', id: ((await created.json()) as { id: number }).id };
}

async function main() {
  const [reportPath] = process.argv.slice(2);
  const { GITHUB_TOKEN, GITHUB_REPOSITORY, PR_NUMBER } = process.env;
  const pullNumber = Number(PR_NUMBER);
  if (!reportPath || !GITHUB_TOKEN || !GITHUB_REPOSITORY || !Number.isInteger(pullNumber) || pullNumber < 1) {
    throw new Error('Usage: GITHUB_TOKEN=… GITHUB_REPOSITORY=owner/repo PR_NUMBER=n tsx src/github/postReviewComment.ts <report.md>');
  }
  const result = await upsertReviewComment({ token: GITHUB_TOKEN, repository: GITHUB_REPOSITORY, pullNumber, body: await readFile(reportPath, 'utf8') });
  console.error(`[comment] ${result.action} review comment ${result.id}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error('[comment] failed', error);
    process.exitCode = 1;
  });
}
