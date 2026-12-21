import { describe, expect, it, vi } from 'vitest';
import type { PostRecord } from '../../../shared/postContract';
import type { QueuedPost } from '../types/post';
import { drainOutbox } from './outboxSync';

const entry = (n: number, extra: Partial<QueuedPost> = {}): QueuedPost => ({
  clientRequestId: `00000000-0000-4000-8000-00000000000${n}`,
  caption: `Queued ${n}`,
  mediaUrl: null,
  createdAt: `2026-12-21T10:0${n}:00.000Z`,
  attempts: 0,
  lastError: null,
  ...extra,
});

const serverPost = (input: { clientRequestId: string; caption: string }): PostRecord => ({
  _id: `mongo-${input.clientRequestId.slice(-1)}`,
  authorUid: 'demo-user',
  clientRequestId: input.clientRequestId,
  caption: input.caption,
  mediaUrl: null,
  createdAt: '2026-12-21T10:10:00.000Z',
});

class Transient extends Error {}
class Permanent extends Error {}
const isRetryable = (error: unknown) => error instanceof Transient;

describe('drainOutbox', () => {
  it('replays oldest-first with the ORIGINAL clientRequestId (safe retry after a timeout)', async () => {
    const send = vi.fn(async (input: { clientRequestId: string; caption: string }) => ({ post: serverPost(input), replayed: true }));
    const onSynced = vi.fn();
    const result = await drainOutbox({ entries: [entry(1), entry(2)], send, isRetryable, onSynced, onFailure: vi.fn() });

    expect(send.mock.calls.map(([input]) => input.clientRequestId)).toEqual([entry(1).clientRequestId, entry(2).clientRequestId]);
    expect(onSynced).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ synced: 2, needsAttention: 0, pausedByTransientError: null });
  });

  it('stops at the first transient failure and keeps the remaining entries queued', async () => {
    const send = vi.fn().mockRejectedValueOnce(new Transient('offline'));
    const onFailure = vi.fn();
    const result = await drainOutbox({ entries: [entry(1), entry(2)], send, isRetryable, onSynced: vi.fn(), onFailure });

    expect(send).toHaveBeenCalledTimes(1);
    expect(onFailure).toHaveBeenCalledWith(entry(1), 'offline', true);
    expect(result.pausedByTransientError).toBe('offline');
  });

  it('a permanently rejected entry (e.g. 409) does not block the posts queued after it', async () => {
    const send = vi.fn()
      .mockRejectedValueOnce(new Permanent('This clientRequestId was already used with a different payload.'))
      .mockImplementation(async (input: { clientRequestId: string; caption: string }) => ({ post: serverPost(input), replayed: false }));
    const onFailure = vi.fn();
    const onSynced = vi.fn();
    const result = await drainOutbox({ entries: [entry(1), entry(2)], send, isRetryable, onSynced, onFailure });

    expect(onFailure).toHaveBeenCalledWith(entry(1), expect.stringContaining('already used'), false);
    expect(onSynced).toHaveBeenCalledWith(entry(2), expect.objectContaining({ clientRequestId: entry(2).clientRequestId }));
    expect(result).toEqual({ synced: 1, needsAttention: 1, pausedByTransientError: null });
  });

  it('skips entries waiting for a user decision instead of replaying them forever', async () => {
    const send = vi.fn(async (input: { clientRequestId: string; caption: string }) => ({ post: serverPost(input), replayed: false }));
    const result = await drainOutbox({
      entries: [entry(1, { needsAttention: true, lastError: '409' }), entry(2)],
      send, isRetryable, onSynced: vi.fn(), onFailure: vi.fn(),
    });
    expect(send).toHaveBeenCalledTimes(1);
    expect(result.needsAttention).toBe(1);
  });
});
