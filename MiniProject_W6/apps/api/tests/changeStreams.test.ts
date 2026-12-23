import { describe, expect, it, vi } from 'vitest';
import { startChangeStreams, toRealtimeEvent, type ChangeEventLike, type ChangeStreamLike, type WatchSource } from '../src/realtime/changeStreams.js';
import { fitPayload } from '../src/realtime/publisher.js';

class FakeStream implements ChangeStreamLike {
  private queue: Array<ChangeEventLike | Error> = [];
  private waiter: { resolve: (v: IteratorResult<ChangeEventLike>) => void; reject: (e: Error) => void } | undefined;
  closed = false;
  push(item: ChangeEventLike | Error) {
    const waiter = this.waiter;
    if (!waiter) return void this.queue.push(item);
    this.waiter = undefined;
    if (item instanceof Error) waiter.reject(item);
    else waiter.resolve({ value: item, done: false });
  }
  async close() {
    this.closed = true;
    this.waiter?.resolve({ value: undefined, done: true });
    this.waiter = undefined;
  }
  [Symbol.asyncIterator](): AsyncIterator<ChangeEventLike> {
    return {
      next: () => {
        if (this.closed) return Promise.resolve({ value: undefined, done: true });
        const item = this.queue.shift();
        if (item instanceof Error) return Promise.reject(item);
        if (item) return Promise.resolve({ value: item, done: false });
        return new Promise((resolve, reject) => (this.waiter = { resolve, reject }));
      }
    };
  }
}

const source = () => {
  const opened: Array<{ stream: FakeStream; resumeAfter: unknown }> = [];
  const watch: WatchSource = { collection: 'petitions', open: (resumeAfter) => { const stream = new FakeStream(); opened.push({ stream, resumeAfter }); return stream; } };
  return { watch, opened };
};
const change = (n: number): ChangeEventLike => ({ _id: { _data: `t${n}` }, operationType: 'update', documentKey: { _id: `pet-${n}` }, fullDocument: { _id: `pet-${n}`, signatures: n, updatedAt: new Date('2026-12-23T00:00:00Z') } });
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('Change Stream → Pusher bridge', () => {
  it('maps fullDocument deltas to JSON-safe events and strips signer uids', () => {
    const event = toRealtimeEvent('petitions', { _id: 't', operationType: 'insert', documentKey: { _id: 's1' }, fullDocument: { _id: 's1', uid: 'secret-uid', petitionId: 'p' } }, new Date('2026-12-23T01:00:00Z'));
    expect(event).toEqual({ collection: 'petitions', operation: 'insert', id: 's1', document: { id: 's1', petitionId: 'p' }, emittedAt: '2026-12-23T01:00:00.000Z' });
    expect(toRealtimeEvent('posts', { _id: 't', operationType: 'delete', documentKey: { _id: 'x' } })).toBeNull();
    expect(fitPayload({ ...event!, document: { body: 'x'.repeat(20_000) } }).document).toBeNull();
  });

  it('publishes in order and resumes after the last delivered token', async () => {
    const { watch, opened } = source();
    const published: string[] = [];
    const bridge = startChangeStreams({ sources: [watch], publish: async (e) => void published.push(e.id), logger: { error: vi.fn(), warn: vi.fn() }, initialBackoffMs: 1 });
    opened[0]!.stream.push(change(1));
    opened[0]!.stream.push(change(2));
    await tick();
    opened[0]!.stream.push(new Error('blip'));
    await tick();
    await tick();
    expect(published).toEqual(['pet-1', 'pet-2']);
    expect(opened[1]!.resumeAfter).toEqual({ _data: 't2' });
    await bridge.close();
    expect(opened[1]!.stream.closed).toBe(true);
  });

  it('drops a poison event after bounded retries and keeps streaming', async () => {
    const { watch, opened } = source();
    const logger = { error: vi.fn(), warn: vi.fn() };
    const bridge = startChangeStreams({ sources: [watch], publish: async (e) => { if (e.id === 'pet-1') throw new Error('pusher 500'); }, logger, publishAttempts: 2 });
    opened[0]!.stream.push(change(1));
    opened[0]!.stream.push(change(2));
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(bridge.stats()).toMatchObject({ delivered: 1, dropped: 1 });
    await bridge.close();
  });

  it('restarts from now when the resume token expired (code 286)', async () => {
    const { watch, opened } = source();
    const logger = { error: vi.fn(), warn: vi.fn() };
    const bridge = startChangeStreams({ sources: [watch], publish: async () => undefined, logger, initialBackoffMs: 1 });
    opened[0]!.stream.push(change(1));
    await tick();
    opened[0]!.stream.push(Object.assign(new Error('history lost'), { code: 286 }));
    await tick();
    await tick();
    expect(opened[1]!.resumeAfter).toBeUndefined();
    await bridge.close();
  });
});
