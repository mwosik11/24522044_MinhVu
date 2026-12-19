import { startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { readSse } from '../lib/sse';
import { TokenBatcher } from '../lib/tokenBatcher';

export type StreamStatus = 'idle' | 'streaming' | 'done' | 'stopped' | 'error';
export type RenderMode = 'batched' | 'naive';

export interface StreamState {
  text: string;
  status: StreamStatus;
  error: string | null;
  /** How many tokens arrived and how many UI updates they cost */
  tokens: number;
  updates: number;
}

const INITIAL: StreamState = { text: '', status: 'idle', error: null, tokens: 0, updates: 0 };

/**
 * Streams the AI summary. In "batched" mode tokens are coalesced per animation frame and
 * committed inside startTransition, so the update is interruptible: a click that arrives
 * mid-stream is handled first (urgent), the text catches up afterwards (non-urgent).
 * "naive" mode (one setState per token) exists only to demonstrate the difference.
 */
export function useTokenStream(url = '/api/v1/ai/summary', mode: RenderMode = 'batched') {
  const [state, setState] = useState<StreamState>(INITIAL);
  const controller = useRef<AbortController | null>(null);
  const batcher = useRef<TokenBatcher | null>(null);

  const stop = useCallback(() => {
    controller.current?.abort();
  }, []);

  const start = useCallback(async () => {
    controller.current?.abort();
    batcher.current?.dispose();
    const abort = new AbortController();
    controller.current = abort;
    let tokens = 0;
    let updates = 0;

    const append = (chunk: string) => {
      updates += 1;
      const snapshot = { tokens, updates };
      startTransition(() => setState((s) => ({ ...s, text: s.text + chunk, ...snapshot })));
    };
    const local = new TokenBatcher(append);
    batcher.current = local;

    setState({ ...INITIAL, status: 'streaming' });
    try {
      const res = await fetch(url, { signal: abort.signal, headers: { Accept: 'text/event-stream' } });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
      for await (const event of readSse(res.body, abort.signal)) {
        if (event.event === 'done') break;
        const token = (JSON.parse(event.data) as { t?: unknown }).t;
        if (typeof token !== 'string') continue;
        tokens += 1;
        if (mode === 'batched') local.push(token);
        else {
          updates += 1;
          const snapshot = { tokens, updates };
          setState((s) => ({ ...s, text: s.text + token, ...snapshot }));
        }
      }
      local.flush();
      setState((s) => ({ ...s, status: abort.signal.aborted ? 'stopped' : 'done', tokens, updates }));
    } catch (err) {
      local.flush();
      if (abort.signal.aborted) setState((s) => ({ ...s, status: 'stopped', tokens, updates }));
      else setState((s) => ({ ...s, status: 'error', error: err instanceof Error ? err.message : String(err) }));
    }
  }, [url, mode]);

  // Unmount: stop the network request and any scheduled frame
  useEffect(
    () => () => {
      controller.current?.abort();
      batcher.current?.dispose();
    },
    [],
  );

  return { ...state, start, stop };
}