/**
 * Coalesces high-frequency streamed tokens into at most one UI update per animation frame.
 *
 * A model can emit 50–100 tokens per second. Calling setState for each one makes React
 * re-render and the browser re-layout that often; a click that lands in the middle has to
 * wait for that queue, which is exactly what Interaction to Next Paint (INP) measures.
 * Batching per frame caps the work at the display rate (≤ 60 updates/s) whatever the token rate.
 */
export type Scheduler = (callback: () => void) => number;
export type Canceller = (handle: number) => void;

export class TokenBatcher {
  private buffer = '';
  private handle: number | null = null;
  private flushes = 0;
  private tokens = 0;

  constructor(
    private readonly onFlush: (chunk: string) => void,
    private readonly schedule: Scheduler = (cb) => requestAnimationFrame(cb),
    private readonly cancel: Canceller = (h) => cancelAnimationFrame(h),
  ) {}

  push(token: string): void {
    this.buffer += token;
    this.tokens += 1;
    if (this.handle === null) this.handle = this.schedule(() => this.flush());
  }

  /** Emit whatever is buffered now (end of stream). */
  flush(): void {
    if (this.handle !== null) {
      this.cancel(this.handle);
      this.handle = null;
    }
    if (!this.buffer) return;
    const chunk = this.buffer;
    this.buffer = '';
    this.flushes += 1;
    this.onFlush(chunk);
  }

  /** Drop pending work without emitting (abort / unmount). */
  dispose(): void {
    if (this.handle !== null) this.cancel(this.handle);
    this.handle = null;
    this.buffer = '';
  }

  get stats(): { tokens: number; flushes: number } {
    return { tokens: this.tokens, flushes: this.flushes };
  }
}