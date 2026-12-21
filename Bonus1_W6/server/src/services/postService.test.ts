import { describe, expect, it, vi } from 'vitest';
import { MemoryPostRepository } from '../testing/memoryPostRepository';
import { IdempotencyConflictError, PostService } from './postService';

const payload = {
  clientRequestId: '7c36cde1-7db3-4f58-a65e-693bfb8321b0',
  caption: 'Evidence update',
  mediaUrl: null,
};

describe('PostService idempotency', () => {
  it('creates once and returns the cached post for an identical retry', async () => {
    const repository = new MemoryPostRepository();
    const broadcast = vi.fn(async () => undefined);
    const service = new PostService(repository, broadcast);

    const first = await service.create('user-1', payload);
    const retry = await service.create('user-1', payload);

    expect(first.replayed).toBe(false);
    expect(retry.replayed).toBe(true);
    expect(retry.post._id).toBe(first.post._id);
    expect(repository.createCalls).toBe(1);
    expect(broadcast).toHaveBeenCalledTimes(2);
  });

  it('rejects reuse of the same request ID with a different payload', async () => {
    const service = new PostService(new MemoryPostRepository());
    await service.create('user-1', payload);

    await expect(service.create('user-1', { ...payload, caption: 'Changed payload' }))
      .rejects.toBeInstanceOf(IdempotencyConflictError);
  });

  it('recovers a concurrent unique-index race without a second insert', async () => {
    const repository = new MemoryPostRepository();
    const service = new PostService(repository);

    const [left, right] = await Promise.all([
      service.create('user-1', payload),
      service.create('user-1', payload),
    ]);

    expect(left.post._id).toBe(right.post._id);
    expect([left.replayed, right.replayed].sort()).toEqual([false, true]);
    expect(repository.createCalls).toBe(2); // Second attempt reached the unique index and recovered E11000.
    const stored = await repository.findLatest(10);
    expect(stored).toHaveLength(1);
  });

  it('does not couple database success to Pusher availability', async () => {
    const repository = new MemoryPostRepository();
    const broadcast = vi.fn(async () => { throw new Error('Pusher unavailable'); });
    const service = new PostService(repository, broadcast);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const result = await service.create('user-1', payload);

    expect(result.post.caption).toBe('Evidence update');
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });
});
