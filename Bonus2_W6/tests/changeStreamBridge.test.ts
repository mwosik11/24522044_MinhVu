import { describe, expect, it, vi } from 'vitest';
import {
  startChangeStreamBridge,
  toRealtimeEvent,
  type ChangeEventLike,
  type ChangeStreamLike,
  type WatchSource
} from '../src/realtime/changeStreamBridge.js';
import { fitPayload, MAX_PUSHER_PAYLOAD_BYTES, type RealtimeEvent } from '../src/realtime/publisher.js';

/** Controllable fake Change Stream: push events, fail it, or let close() end it. */
class FakeStream implements ChangeStreamLike {
  private queue: Array<ChangeEventLike | Error> = [];
  private waiting: ((value: IteratorResult<ChangeEventLike>) => void) | undefined;
  private failWaiting: ((error: Error) => void) | undefined;
  closed = false;
  push(item: ChangeEventLike | Error) {
    if (this.waiting) {
      const resolve = this.waiting;
      const reject = this.failWaiting!;
      this.waiting = this.failWaiting = undefined;
      if (item instanceof Error) reject(item);
      else resolve({ value: item, done: false });
    } else this.queue.push(item);
  }
  async close() {
    this.closed = true;
    this.waiting?.({ value: undefined, done: true });
    this.waiting = undefined;
  }
  [Symbol.asyncIterator](): AsyncIterator<ChangeEventLike> {
    return {
      next: () => {
        if (this.closed) return Promise.resolve({ value: undefined, done: true });
        const item = this.queue.shift();
        if (item instanceof Error) return Promise.reject(item);
        if (item) return Promise.resolve({ value: item, done: false });
        return new Promise((resolve, reject) => {
          this.waiting = resolve;
          this.failWaiting = reject;
        });
      }
    };
  }
}

function fakeSource() {
  const opened: Array<{ stream: FakeStream; resumeAfter: unknown }> = [];
  const source: WatchSource = {
    collection: 'posts',
    open: (resumeAfter) => {
      const stream = new FakeStream();
      opened.push({ stream, resumeAfter });
      return stream;
    }
  };
  return { source, opened };
}

const insert = (n: number): ChangeEventLike => ({
  _id: { _data: `token-${n}` },
  operationType: 'insert',
  documentKey: { _id: `doc-${n}` },
  fullDocument: { _id: `doc-${n}`, caption: `post ${n}`, createdAt: new Date('2026-12-22T00:00:00Z') }
});
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('toRealtimeEvent', () => {
  it('maps a change event to a JSON-safe delta with a stable id', () => {
    const event = toRealtimeEvent('posts', insert(1), new Date('2026-12-22T01:00:00Z'));
    expect(event).toEqual({
      collection: 'posts',
      operation: 'insert',
      id: 'doc-1',
      document: { id: 'doc-1', caption: 'post 1', createdAt: '2026-12-22T00:00:00.000Z' },
      emittedAt: '2026-12-22T01:00:00.000Z'
    });
  });
  it('keeps update deltas whose document vanished, and ignores other operations', () => {
    expect(toRealtimeEvent('posts', { _id: 't', operationType: 'update', documentKey: { _id: 'x' }, fullDocument: null })?.document).toBeNull();
    expect(toRealtimeEvent('posts', { _id: 't', operationType: 'delete', documentKey: { _id: 'x' } })).toBeNull();
  });
  it('drops the document from oversized payloads (Pusher 10 KB limit)', () => {
    const big: RealtimeEvent = { collection: 'posts', operation: 'insert', id: 'x', document: { caption: 'x'.repeat(MAX_PUSHER_PAYLOAD_BYTES) }, emittedAt: '' };
    expect(fitPayload(big).document).toBeNull();
  });
});

describe('startChangeStreamBridge', () => {
  it('publishes each event and resumes after the last delivered token when the stream fails', async () => {
    const { source, opened } = fakeSource();
    const published: string[] = [];
    const logger = { error: vi.fn(), warn: vi.fn() };
    const bridge = startChangeStreamBridge({ sources: [source], publish: async (e) => void published.push(e.id), logger, initialBackoffMs: 1 });
    opened[0]!.stream.push(insert(1));
    opened[0]!.stream.push(insert(2));
    await tick();
    opened[0]!.stream.push(new Error('network blip'));
    await tick();
    await tick();
    expect(published).toEqual(['doc-1', 'doc-2']);
    expect(opened).toHaveLength(2);
    expect(opened[1]!.resumeAfter).toEqual({ _data: 'token-2' });
    expect(opened[0]!.stream.closed).toBe(true);
    await bridge.close();
    expect(opened[1]!.stream.closed).toBe(true);
  });

  it('retries a failing publish a bounded number of times, then drops it and keeps streaming', async () => {
    const { source, opened } = fakeSource();
    let calls = 0;
    const logger = { error: vi.fn(), warn: vi.fn() };
    const bridge = startChangeStreamBridge({
      sources: [source],
      publish: async (event) => {
        calls += 1;
        if (event.id === 'doc-1') throw new Error('pusher down');
      },
      logger,
      publishAttempts: 3,
      publishRetryDelayMs: 1
    });
    opened[0]!.stream.push(insert(1));
    opened[0]!.stream.push(insert(2));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(calls).toBe(4); // 3 attempts for doc-1, 1 for doc-2
    expect(bridge.stats()).toMatchObject({ delivered: 1, dropped: 1 });
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('dropped insert doc-1 after 3 attempts'), 'pusher down');
    await bridge.close();
  });

  it('forgets an expired resume token (ChangeStreamHistoryLost) instead of looping on it', async () => {
    const { source, opened } = fakeSource();
    const logger = { error: vi.fn(), warn: vi.fn() };
    const bridge = startChangeStreamBridge({ sources: [source], publish: async () => undefined, logger, initialBackoffMs: 1 });
    opened[0]!.stream.push(insert(1));
    await tick();
    opened[0]!.stream.push(Object.assign(new Error('history lost'), { code: 286 }));
    await tick();
    await tick();
    expect(opened[1]!.resumeAfter).toBeUndefined();
    expect(logger.warn).toHaveBeenCalled();
    await bridge.close();
  });

  it('backs off exponentially up to the cap and close() interrupts the wait', async () => {
    let opens = 0;
    const source: WatchSource = {
      collection: 'reels',
      open: () => {
        opens += 1;
        throw new Error('not primary');
      }
    };
    const logger = { error: vi.fn(), warn: vi.fn() };
    const bridge = startChangeStreamBridge({ sources: [source], publish: async () => undefined, logger, initialBackoffMs: 10, maxBackoffMs: 20 });
    await new Promise((resolve) => setTimeout(resolve, 75));
    const messages = logger.error.mock.calls.map((call) => String(call[0]));
    expect(messages.slice(0, 3).map((m) => /in (\d+) ms/.exec(m)?.[1])).toEqual(['10', '20', '20']);
    const started = Date.now();
    await bridge.close();
    expect(Date.now() - started).toBeLessThan(15);
    const openedAtClose = opens;
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(opens).toBe(openedAtClose);
  });
});
