import type { WebMcpClient } from './modelContext';

export interface ConsentRequest { tool: string; title: string; details: string[] }
interface Pending extends ConsentRequest { resolve(approved: boolean): void }

/**
 * Human-in-the-loop gate for mutating agent tools. The pending request lives in a tiny external
 * store (a Promise resolver is not serialisable reducer state); <ConsentDialog> renders it.
 * Only one request may be pending, so an agent cannot stack dialogs.
 */
let pending: Pending | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export const consentStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot: () => pending,
  resolve(approved: boolean) {
    const current = pending;
    if (!current) return;
    pending = null;
    emit();
    current.resolve(approved);
  }
};

export function requestHumanConsent(request: ConsentRequest, signal?: AbortSignal): Promise<boolean> {
  if (pending || signal?.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    pending = { ...request, resolve };
    emit();
    signal?.addEventListener('abort', () => consentStore.resolve(false), { once: true });
  });
}

/**
 * The course contract name. When the browser passes a client with requestUserInteraction (WebMCP),
 * the dialog runs inside it so the agent is paused while the human decides.
 */
export function requestUserInteraction(client: WebMcpClient | undefined, request: ConsentRequest): Promise<boolean> {
  const ask = () => requestHumanConsent(request, client?.signal);
  return typeof client?.requestUserInteraction === 'function' ? client.requestUserInteraction(ask) : ask();
}
