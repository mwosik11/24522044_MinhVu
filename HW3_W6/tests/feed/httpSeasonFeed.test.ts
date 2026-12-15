import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpSeasonFeed } from '../../src/feed/httpSeasonFeed';
import { createFeed, DEFAULT_POLL_MS, pollInterval } from '../../src/feed/createFeed';
import { DemoReplayFeed } from '../../src/feed/demoReplayFeed';

const raw = JSON.parse(readFileSync(path.resolve('public/data/season.json'), 'utf8')) as Record<string, unknown>;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
  document.dispatchEvent(new Event('visibilitychange'));
}

describe('HttpSeasonFeed', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setVisibility('visible');
  });
  afterEach(() => vi.useRealTimers());

  it('does nothing until subscribed, then loads and validates the season', async () => {
    const fetchImpl = vi.fn(async () => json(raw));
    const feed = new HttpSeasonFeed({ url: '/data/season.json', intervalMs: 30_000, fetchImpl, now: () => 1000 });
    expect(fetchImpl).not.toHaveBeenCalled();

    const listener = vi.fn();
    feed.subscribe(listener);
    await vi.waitFor(() => expect(feed.getSnapshot().status).toBe('ready'));
    expect(feed.getSnapshot()).toMatchObject({ updatedAt: 1000, error: null, stale: false, mode: 'live' });
    expect(feed.getSnapshot().season?.focusTeamId).toBe('man-dan');
    expect(fetchImpl).toHaveBeenCalledWith('/data/season.json', expect.objectContaining({ cache: 'no-cache' }));
    expect(listener).toHaveBeenCalled();
  });

  it('polls on the interval and keeps the same season object when the revision is unchanged', async () => {
    const fetchImpl = vi.fn(async () => json(raw));
    const feed = new HttpSeasonFeed({ url: '/s.json', intervalMs: 30_000, fetchImpl });
    feed.subscribe(() => {});
    await vi.waitFor(() => expect(feed.getSnapshot().status).toBe('ready'));
    const first = feed.getSnapshot().season;

    await vi.advanceTimersByTimeAsync(30_000);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(feed.getSnapshot().season).toBe(first); // no re-render for identical data
  });

  it('publishes a new season when the revision changes', async () => {
    const changed = { ...raw, revision: 'changed' };
    const fetchImpl = vi.fn().mockResolvedValueOnce(json(raw)).mockResolvedValueOnce(json(changed));
    const feed = new HttpSeasonFeed({ url: '/s.json', intervalMs: 10_000, fetchImpl });
    feed.subscribe(() => {});
    await vi.waitFor(() => expect(feed.getSnapshot().season?.revision).toBe(raw.revision));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(feed.getSnapshot().season?.revision).toBe('changed');
  });

  it('keeps the last good data as stale on failure and backs off exponentially', async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(json(raw))
      .mockResolvedValueOnce(json({}, 503))
      .mockResolvedValue(json({}, 503));
    const feed = new HttpSeasonFeed({ url: '/s.json', intervalMs: 10_000, fetchImpl });
    feed.subscribe(() => {});
    await vi.waitFor(() => expect(feed.getSnapshot().status).toBe('ready'));

    await vi.advanceTimersByTimeAsync(10_000); // 2nd call fails
    expect(feed.getSnapshot()).toMatchObject({ status: 'ready', stale: true, error: 'HTTP 503 while loading the table' });
    expect(feed.getSnapshot().season).not.toBeNull();

    await vi.advanceTimersByTimeAsync(10_000); // back-off doubled: nothing yet
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('reports a broken data contract, but not network errors', async () => {
    const onDataError = vi.fn();
    const fetchImpl = vi.fn().mockResolvedValueOnce(json({ nope: true })).mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const feed = new HttpSeasonFeed({ url: '/s.json', intervalMs: 10_000, fetchImpl, onDataError });
    feed.subscribe(() => {});
    await vi.waitFor(() => expect(feed.getSnapshot().status).toBe('error'));
    expect(onDataError).toHaveBeenCalledTimes(1);
    expect(feed.getSnapshot().season).toBeNull();

    await vi.advanceTimersByTimeAsync(20_000);
    expect(feed.getSnapshot().error).toBe('Failed to fetch');
    expect(onDataError).toHaveBeenCalledTimes(1);
  });

  it('pauses while the tab is hidden and refreshes immediately when visible again', async () => {
    const fetchImpl = vi.fn(async () => json(raw));
    const feed = new HttpSeasonFeed({ url: '/s.json', intervalMs: 10_000, fetchImpl });
    feed.subscribe(() => {});
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(1));

    setVisibility('hidden');
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchImpl).toHaveBeenCalledTimes(1);

    setVisibility('visible');
    await vi.waitFor(() => expect(fetchImpl).toHaveBeenCalledTimes(2));
  });

  it('stops polling and aborts the in-flight request when the last subscriber leaves', async () => {
    let signal: AbortSignal | undefined;
    const fetchImpl = vi.fn((_url: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise<Response>(() => {});
    });
    const feed = new HttpSeasonFeed({ url: '/s.json', intervalMs: 10_000, fetchImpl: fetchImpl as unknown as typeof fetch });
    const unsubscribe = feed.subscribe(() => {});
    expect(signal?.aborted).toBe(false);
    unsubscribe();
    expect(signal?.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it('times out a hanging request with a readable message', async () => {
    const fetchImpl = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))),
    );
    const feed = new HttpSeasonFeed({ url: '/s.json', intervalMs: 30_000, timeoutMs: 5_000, fetchImpl: fetchImpl as unknown as typeof fetch });
    feed.subscribe(() => {});
    await vi.advanceTimersByTimeAsync(5_000);
    expect(feed.getSnapshot()).toMatchObject({ status: 'error', error: 'Máy chủ phản hồi quá chậm' });
  });
});

describe('createFeed', () => {
  it('clamps the poll interval to a sane minimum', () => {
    expect(pollInterval(undefined)).toBe(DEFAULT_POLL_MS);
    expect(pollInterval('abc')).toBe(DEFAULT_POLL_MS);
    expect(pollInterval('1000')).toBe(DEFAULT_POLL_MS);
    expect(pollInterval('15000')).toBe(15_000);
  });

  it('chooses the demo replay with ?feed=demo, the HTTP poller otherwise', () => {
    expect(createFeed({ search: '?feed=demo', baseUrl: '/', pollMs: undefined })).toBeInstanceOf(DemoReplayFeed);
    expect(createFeed({ search: '', baseUrl: '/repo/', pollMs: undefined })).toBeInstanceOf(HttpSeasonFeed);
  });
});