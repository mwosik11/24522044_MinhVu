// Human-in-the-loop consent gate.
// The pending request lives in a tiny external store (read by <ConsentDialog> via useSyncExternalStore)
// because a Promise resolver is not serializable state and must never go into the reducer.

let pending = null
const listeners = new Set()

function emit() {
  for (const listener of listeners) listener()
}

export function subscribeConsent(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getPendingConsent() {
  return pending
}

export function resolveConsent(approved) {
  if (!pending) return
  const { resolve } = pending
  pending = null
  emit()
  resolve(approved)
}

// Opens the in-page confirmation dialog and resolves true (approved) or false (declined / aborted).
// Only ONE request can be pending: an agent cannot flood the user with stacked dialogs.
export function requestHumanConsent(request, signal) {
  if (pending) return Promise.resolve(false)
  if (signal?.aborted) return Promise.resolve(false)

  return new Promise((resolve) => {
    pending = { ...request, resolve }
    emit()
    signal?.addEventListener('abort', () => resolveConsent(false), { once: true })
  })
}

// Name kept from the course contract. The current WebMCP spec has no client.requestUserInteraction,
// so the page itself shows the dialog; on early-preview builds that still pass a client object with
// requestUserInteraction(callback), we run our dialog inside it so the browser knows the agent is waiting.
export async function requestUserInteraction(client, request) {
  const ask = () => requestHumanConsent(request, client?.signal)
  if (typeof client?.requestUserInteraction === 'function') {
    return client.requestUserInteraction(ask)
  }
  return ask()
}