import { beforeEach, describe, expect, it } from 'vitest';
import { createOfflinePostQueue } from './offlineQueue';

let queueName = '';

beforeEach(() => {
  queueName = `bonus1-test-${crypto.randomUUID()}`;
});

describe('IndexedDB offline post queue', () => {
  it('persists requests with stable IDs and returns them oldest-first', async () => {
    const queue = createOfflinePostQueue(queueName);
    await queue.enqueue({
      clientRequestId: 'a4f8df65-1f55-4cb6-8c9d-e8d4d17a191e',
      caption: 'Second post',
      mediaUrl: null,
    }, '2026-12-21T10:02:00.000Z');
    await queue.enqueue({
      clientRequestId: 'b4f8df65-1f55-4cb6-8c9d-e8d4d17a191e',
      caption: 'First post',
      mediaUrl: null,
    }, '2026-12-21T10:01:00.000Z');

    const entries = await queue.list();
    expect(entries.map((entry) => entry.caption)).toEqual(['First post', 'Second post']);
    expect(entries[0].attempts).toBe(0);
  });

  it('records failed attempts and removes an item after successful sync', async () => {
    const queue = createOfflinePostQueue(queueName);
    const id = 'c4f8df65-1f55-4cb6-8c9d-e8d4d17a191e';
    await queue.enqueue({ clientRequestId: id, caption: 'Retry me', mediaUrl: null });
    await queue.recordFailure(id, 'Network timeout');

    const [failed] = await queue.list();
    expect(failed.attempts).toBe(1);
    expect(failed.lastError).toBe('Network timeout');

    await queue.remove(id);
    expect(await queue.list()).toHaveLength(0);
  });
});

describe('IndexedDB outbox — attention flag', () => {
  it('marks a permanently rejected entry and clears the flag on an explicit retry', async () => {
    const queue = createOfflinePostQueue(`bonus1-test-${crypto.randomUUID()}`);
    const id = 'd4f8df65-1f55-4cb6-8c9d-e8d4d17a191e';
    await queue.enqueue({ clientRequestId: id, caption: 'Rejected', mediaUrl: null });
    await queue.recordFailure(id, 'HTTP 409', true);
    expect((await queue.list())[0]).toMatchObject({ needsAttention: true, attempts: 1, lastError: 'HTTP 409' });

    await queue.markForRetry(id);
    expect((await queue.list())[0]?.needsAttention).toBe(false);
  });

  it('survives a "reload": a second queue instance on the same database sees the entry', async () => {
    const name = `bonus1-test-${crypto.randomUUID()}`;
    const id = 'e4f8df65-1f55-4cb6-8c9d-e8d4d17a191e';
    await createOfflinePostQueue(name).enqueue({ clientRequestId: id, caption: 'Persisted', mediaUrl: null });
    const afterReload = await createOfflinePostQueue(name).list();
    expect(afterReload.map((e) => e.clientRequestId)).toEqual([id]);
  });
});
