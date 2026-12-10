import { auth } from '../lib/firebase.js'

// Dev: leave empty → uses the Vite proxy. Deploy: VITE_API_BASE_URL=https://your-api.onrender.com
export const API_BASE = import.meta.env.VITE_API_BASE_URL ?? ''

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

async function authHeader() {
  const user = auth.currentUser
  if (!user) throw new ApiError('You are signed out', 401)
  // getIdToken() returns the cached token and refreshes it automatically when it is about to expire
  return { Authorization: `Bearer ${await user.getIdToken()}` }
}

async function request(path, { method = 'GET', body, signal } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    signal,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(await authHeader()),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(data?.error ?? `HTTP ${res.status}`, res.status, data)
  return data
}

export function fetchHistory(roomId, { before, signal } = {}) {
  const query = new URLSearchParams({ limit: '30', ...(before ? { before } : {}) })
  return request(`/api/v2/rooms/${encodeURIComponent(roomId)}/messages?${query}`, { signal })
}

export function postMessage(roomId, { text, via = 'human' }, { signal } = {}) {
  return request(`/api/v2/rooms/${encodeURIComponent(roomId)}/messages`, { method: 'POST', body: { text, via }, signal })
}