import { describe, expect, it, vi } from 'vitest';
import { upsertReviewComment } from '../src/github/postReviewComment.js';
import { REVIEW_MARKER } from '../src/review/renderMarkdown.js';

const body = `${REVIEW_MARKER}\n# report`;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

describe('sticky PR review comment', () => {
  it('creates the comment once…', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => (init?.method === 'POST' ? json({ id: 42 }, 201) : json([])));
    const result = await upsertReviewComment({ token: 't', repository: 'o/r', pullNumber: 5, body, fetchImpl: fetchImpl as typeof fetch });
    expect(result).toEqual({ action: 'created', id: 42 });
    expect(fetchImpl.mock.calls.at(-1)![0]).toBe('https://api.github.com/repos/o/r/issues/5/comments');
  });

  it('…and edits the bot\'s marked comment on later runs, ignoring look-alike human comments', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => {
      if (init?.method === 'PATCH') return json({ id: 9 });
      return json([{ id: 8, body: `${REVIEW_MARKER} fake`, user: { type: 'User' } }, { id: 9, body: `${REVIEW_MARKER} old`, user: { type: 'Bot' } }]);
    });
    const result = await upsertReviewComment({ token: 't', repository: 'o/r', pullNumber: 5, body, fetchImpl: fetchImpl as typeof fetch });
    expect(result).toEqual({ action: 'updated', id: 9 });
    const patch = fetchImpl.mock.calls.find(([, init]) => init?.method === 'PATCH')!;
    expect(String(patch[0])).toContain('/issues/comments/9');
  });

  it('never uses a review/approve/merge endpoint and refuses unmarked bodies or bad repo names', async () => {
    const fetchImpl = vi.fn(async (_url: string | URL | Request, init?: RequestInit) => (init?.method === 'POST' ? json({ id: 1 }, 201) : json([])));
    await expect(upsertReviewComment({ token: 't', repository: 'o/r', pullNumber: 5, body: 'no marker', fetchImpl: fetchImpl as typeof fetch })).rejects.toThrow(/marker/);
    await expect(upsertReviewComment({ token: 't', repository: '../x', pullNumber: 5, body, fetchImpl: fetchImpl as typeof fetch })).rejects.toThrow(/repository/);
    await upsertReviewComment({ token: 't', repository: 'o/r', pullNumber: 5, body, fetchImpl: fetchImpl as typeof fetch });
    expect(fetchImpl.mock.calls.length).toBeGreaterThan(0);
    expect(fetchImpl.mock.calls.every(([url]) => !/\/(reviews|merge)/.test(String(url)))).toBe(true);
  });
});
