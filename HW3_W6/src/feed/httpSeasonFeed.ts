import { parseSeason, SeasonDataError } from '../domain/schema';
import { initialFeedState, type FeedState, type SeasonFeed } from './types';

export interface HttpFeedOptions {
  url: string;
  intervalMs: number;
  /** Abort a single request after this long */
  timeoutMs?: number;
  /** Cap for the exponential back-off after failures */
  maxBackoffMs?: number;
  fetchImpl?: typeof fetch;
  now?: () => number;
  /** Reports problems that need a developer (broken data contract), not routine network blips */
  onDataError?: (error: Error) => void;
}

/**
 * Polls the season JSON and exposes it as an external store.
 *
 * - polling starts with the first subscriber and stops (aborting any request) with the last one
 * - paused while the tab is hidden; an immediate refresh when it becomes visible again
 * - identical `revision` → no new snapshot, so React does not re-render
 * - on failure the last good data stays on screen (marked stale) and the delay backs off ×2
 */
export class HttpSeasonFeed implements SeasonFeed {
  private state: FeedState = initialFeedState('live');
  private readonly listeners = new Set<() => void>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private controller: AbortController | undefined;
  private failures = 0;
  private readonly fetchImpl: typeof fetch;
  private readonly now: () => number;

  constructor(private readonly options: HttpFeedOptions) {
    this.fetchImpl = options.fetchImpl ?? ((...args) => fetch(...args));
    this.now = options.now ?? Date.now;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    if (this.listeners.size === 1) this.start();
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) this.stop();
    };
  };

  getSnapshot = (): FeedState => this.state;

  refresh = async (): Promise<void> => {
    this.clearTimer();
    this.controller?.abort();
    const controller = new AbortController();
    this.controller = controller;
    const timeout = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), this.options.timeoutMs ?? 10_000);

    try {
      const response = await this.fetchImpl(this.options.url, {
        signal: controller.signal,
        cache: 'no-cache',
        headers: { Accept: 'application/json' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} while loading the table`);
      const season = parseSeason(await response.json());
      this.failures = 0;
      const unchanged = this.state.season?.revision === season.revision;
      this.setState({
        status: 'ready',
        season: unchanged ? this.state.season : season,
        updatedAt: this.now(),
        error: null,
        stale: false,
      });
    } catch (err) {
      if (controller.signal.aborted && controller !== this.controller) return; // superseded by a newer refresh
      if (!this.listeners.size) return; // unsubscribed meanwhile
      this.failures += 1;
      // DOMException is not an Error subclass in every runtime: read the name structurally
      const timedOut = (err as { name?: unknown } | null)?.name === 'TimeoutError';
      const error = err instanceof Error ? err : new Error(String(err));
      if (error instanceof SeasonDataError) this.options.onDataError?.(error);
      this.setState({
        status: this.state.season ? 'ready' : 'error',
        error: timedOut ? 'Máy chủ phản hồi quá chậm' : error.message,
        stale: this.state.season !== null,
      });
    } finally {
      clearTimeout(timeout);
      // Only the newest request owns the polling schedule
      if (this.controller === controller) {
        this.controller = undefined;
        this.schedule();
      }
    }
  };

  private start(): void {
    document.addEventListener('visibilitychange', this.onVisibility);
    void this.refresh();
  }

  private stop(): void {
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.clearTimer();
    this.controller?.abort();
    this.controller = undefined;
  }

  private readonly onVisibility = (): void => {
    if (document.visibilityState === 'visible') void this.refresh();
    else this.clearTimer();
  };

  private schedule(): void {
    this.clearTimer();
    if (!this.listeners.size || document.visibilityState === 'hidden') return;
    const backoff = Math.min(this.options.intervalMs * 2 ** this.failures, this.options.maxBackoffMs ?? 300_000);
    this.timer = setTimeout(() => void this.refresh(), backoff);
  }

  private clearTimer(): void {
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
  }

  private setState(patch: Partial<FeedState>): void {
    const next = { ...this.state, ...patch };
    if (
      next.season === this.state.season &&
      next.status === this.state.status &&
      next.error === this.state.error &&
      next.stale === this.state.stale &&
      next.updatedAt === this.state.updatedAt
    ) {
      return;
    }
    this.state = next;
    for (const listener of this.listeners) listener();
  }
}