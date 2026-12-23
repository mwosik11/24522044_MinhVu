import { useCallback, useEffect, useState } from 'react';

export type Resource<T> = { status: 'loading' } | { status: 'error'; error: Error } | { status: 'ready'; data: T };

/**
 * Loads data with an AbortController: navigating away (unmount) or changing `key` cancels the
 * in-flight request, so a slow response can never overwrite newer state. The result is stored with
 * the key it belongs to; a different key simply reads as "loading" (no synchronous setState in the effect).
 */
export function useApi<T>(key: string, load: (signal: AbortSignal) => Promise<T>): [Resource<T>, () => void] {
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${key}#${attempt}`;
  const [result, setResult] = useState<{ key: string; resource: Resource<T> } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, resource: { status: 'ready', data } });
      },
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ key: requestKey, resource: { status: 'error', error: error instanceof Error ? error : new Error(String(error)) } });
      }
    );
    return () => controller.abort();
    // `load` is keyed by `key` (callers pass inline closures).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestKey]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return [result?.key === requestKey ? result.resource : { status: 'loading' }, retry];
}
