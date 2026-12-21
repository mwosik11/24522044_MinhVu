// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const channel = { bind: vi.fn(), unbind: vi.fn() };
const pusherInstance = { subscribe: vi.fn(() => channel), unsubscribe: vi.fn(), disconnect: vi.fn() };
const PusherMock = vi.fn(function Pusher() { return pusherInstance; });
vi.mock('pusher-js', () => ({ default: PusherMock }));

const validPost = {
  _id: 'mongo-1',
  authorUid: 'demo-user',
  clientRequestId: '0b9f3c1e-8a4d-4c2b-9e7f-1a2b3c4d5e6f',
  caption: 'From another tab',
  mediaUrl: null,
  createdAt: '2026-12-21T10:00:00.000Z',
};

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  vi.stubEnv('VITE_PUSHER_KEY', 'test-key');
  vi.stubEnv('VITE_PUSHER_CLUSTER', 'ap1');
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('usePusherPosts', () => {
  it('subscribes once, forwards only schema-valid post:created payloads, and tears down on unmount', async () => {
    const { usePusherPosts } = await import('./usePusherPosts');
    const onPost = vi.fn();
    const { result, rerender, unmount } = renderHook(({ cb }) => usePusherPosts(cb), { initialProps: { cb: onPost } });

    expect(result.current).toBe(true);
    expect(PusherMock).toHaveBeenCalledWith('test-key', { cluster: 'ap1', forceTLS: true });
    expect(pusherInstance.subscribe).toHaveBeenCalledWith('posts');

    const handler = channel.bind.mock.calls[0]![1] as (payload: unknown) => void;
    handler(validPost);
    handler({ caption: 'malformed, no _id or clientRequestId' });
    expect(onPost).toHaveBeenCalledTimes(1);
    expect(onPost).toHaveBeenCalledWith(validPost);

    // A new callback must be used without re-subscribing (no duplicate listeners).
    const nextCallback = vi.fn();
    rerender({ cb: nextCallback });
    handler(validPost);
    expect(nextCallback).toHaveBeenCalledTimes(1);
    expect(pusherInstance.subscribe).toHaveBeenCalledTimes(1);

    unmount();
    expect(channel.unbind).toHaveBeenCalledWith('post:created', handler);
    expect(pusherInstance.unsubscribe).toHaveBeenCalledWith('posts');
    expect(pusherInstance.disconnect).toHaveBeenCalled();
  });

  it('stays disabled (no connection) when Pusher is not configured', async () => {
    vi.stubEnv('VITE_PUSHER_KEY', '');
    const { usePusherPosts } = await import('./usePusherPosts');
    const { result } = renderHook(() => usePusherPosts(vi.fn()));
    expect(result.current).toBe(false);
    expect(PusherMock).not.toHaveBeenCalled();
  });
});
