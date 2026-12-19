import { describe, expect, it, vi } from 'vitest';
import { TokenBatcher } from '../src/lib/tokenBatcher';

/** Manual "frame clock": tests decide when a frame happens. */
function frames() {
  const queue = new Map<number, () => void>();
  let id = 0;
  return {
    schedule: (cb: () => void) => {
      id += 1;
      queue.set(id, cb);
      return id;
    },
    cancel: (h: number) => queue.delete(h),
    tick: () => {
      const pending = [...queue.values()];
      queue.clear();
      pending.forEach((cb) => cb());
    },
    get pending() {
      return queue.size;
    },
  };
}

describe('TokenBatcher', () => {
  it('coalesces any number of tokens into one update per frame', () => {
    const clock = frames();
    const onFlush = vi.fn();
    const b = new TokenBatcher(onFlush, clock.schedule, clock.cancel);
    for (let i = 0; i < 100; i += 1) b.push(`t${i} `);
    expect(onFlush).not.toHaveBeenCalled();
    expect(clock.pending).toBe(1); // only one frame requested
    clock.tick();
    expect(onFlush).toHaveBeenCalledTimes(1);
    expect(onFlush.mock.calls[0]?.[0]).toMatch(/^t0 t1 .* t99 $/);
    expect(b.stats).toEqual({ tokens: 100, flushes: 1 });
  });

  it('keeps order across frames and loses nothing', () => {
    const clock = frames();
    let text = '';
    const b = new TokenBatcher((c) => (text += c), clock.schedule, clock.cancel);
    b.push('a');
    b.push('b');
    clock.tick();
    b.push('c');
    clock.tick();
    expect(text).toBe('abc');
    expect(b.stats.flushes).toBe(2);
  });

  it('flush() emits immediately and cancels the scheduled frame', () => {
    const clock = frames();
    const onFlush = vi.fn();
    const b = new TokenBatcher(onFlush, clock.schedule, clock.cancel);
    b.push('end');
    b.flush();
    expect(onFlush).toHaveBeenCalledWith('end');
    expect(clock.pending).toBe(0);
    b.flush(); // nothing buffered: no empty update
    expect(onFlush).toHaveBeenCalledTimes(1);
  });

  it('dispose() drops pending work without emitting (unmount / abort)', () => {
    const clock = frames();
    const onFlush = vi.fn();
    const b = new TokenBatcher(onFlush, clock.schedule, clock.cancel);
    b.push('x');
    b.dispose();
    clock.tick();
    expect(onFlush).not.toHaveBeenCalled();
  });

  it('defaults to requestAnimationFrame', () => {
    const raf = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(7);
    new TokenBatcher(() => {}).push('x');
    expect(raf).toHaveBeenCalledTimes(1);
  });
});