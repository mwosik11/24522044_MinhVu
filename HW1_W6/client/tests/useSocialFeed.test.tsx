import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { makePost } from './fixtures';

// ---- pusher-js test double: records the subscription lifecycle -------------
const lifecycle = vi.hoisted(() => ({
  instances: 0,
  handlers: new Map<string, (data: unknown) => void>(),
  unbindAll: vi.fn(),
  unsubscribe: vi.fn(),
  disconnect: vi.fn(),
}));

vi.mock('pusher-js', () => ({
  default: class FakePusher {
    connection = { bind: vi.fn(), unbind_all: vi.fn() };
    constructor() {
      lifecycle.instances += 1;
    }
    subscribe() {
      return {
        bind: (event: string, fn: (data: unknown) => void) => lifecycle.handlers.set(event, fn),
        unbind_all: lifecycle.unbindAll,
      };
    }
    unsubscribe = lifecycle.unsubscribe;
    disconnect = lifecycle.disconnect;
  },
}));

vi.mock('../src/lib/env', () => ({
  clientEnv: { apiBaseUrl: '', firebase: null, pusher: { key: 'pk', cluster: 'ap1' } },
}));

const { useSocialFeed } = await import('../src/features/feed/useSocialFeed');

beforeEach(() => {
  lifecycle.instances = 0;
  lifecycle.handlers.clear();
});

describe('useSocialFeed', () => {
  it('loads the feed once, then merges Pusher deltas without refetching', async () => {
    const initial = [makePost(), makePost()];
    const load = vi.fn(async () => initial);
    const { result } = renderHook(() => useSocialFeed(load));

    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(lifecycle.instances).toBe(1);

    const incoming = makePost();
    act(() => lifecycle.handlers.get('inserted')?.(incoming));
    act(() => lifecycle.handlers.get('inserted')?.(incoming)); // duplicate delivery

    expect(result.current.state.items.map((i) => i.post._id)).toEqual([incoming._id, ...initial.map((p) => p._id)]);
    expect(load).toHaveBeenCalledOnce();
  });

  it('drops malformed realtime payloads (Zod boundary)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { result } = renderHook(() => useSocialFeed(async () => []));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));

    act(() => lifecycle.handlers.get('inserted')?.({ _id: 1, caption: '<script>' }));
    expect(result.current.state.items).toHaveLength(0);
    expect(warn).toHaveBeenCalled();
  });

  it('tears the socket down completely on unmount', async () => {
    const { unmount, result } = renderHook(() => useSocialFeed(async () => []));
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    unmount();
    expect(lifecycle.unbindAll).toHaveBeenCalled();
    expect(lifecycle.unsubscribe).toHaveBeenCalledWith('posts');
    expect(lifecycle.disconnect).toHaveBeenCalled();
  });

  it('reports load errors and recovers on reload', async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error('HTTP 503')).mockResolvedValue([makePost()]);
    const { result } = renderHook(() => useSocialFeed(load));
    await waitFor(() => expect(result.current.state).toMatchObject({ status: 'error', error: 'HTTP 503' }));

    act(() => result.current.reload());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(result.current.state.items).toHaveLength(1);
  });

  it('aborts the in-flight request on unmount without reporting an error', async () => {
    let seen: AbortSignal | undefined;
    const load = vi.fn((signal: AbortSignal) => {
      seen = signal;
      return new Promise<never>(() => {});
    });
    const { unmount } = renderHook(() => useSocialFeed(load));
    unmount();
    expect(seen?.aborted).toBe(true);
  });
});