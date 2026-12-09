import { getVoterId } from '../lib/voterId.js'

// Dev: leave empty → uses the Vite proxy. Deploy: VITE_API_BASE_URL=https://your-api.example.com
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? ''

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

async function request(path, { method = 'GET', signal } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    signal,
    headers: { Accept: 'application/json', 'X-Voter-Id': getVoterId() },
  })
  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(body?.error ?? `HTTP ${res.status}`, res.status, body)
  return body
}

export function fetchReels({ signal } = {}) {
  return request('/api/v2/reels', { signal }).then((body) => body.items)
}

export function endorseReel(reelId, { signal } = {}) {
  return request(`/api/v2/reels/${encodeURIComponent(reelId)}/endorse`, { method: 'PATCH', signal })
}

export function fetchCaseTimeline({ signal } = {}) {
  return request('/api/v2/case/timeline', { signal }).then((body) => body.events)
}