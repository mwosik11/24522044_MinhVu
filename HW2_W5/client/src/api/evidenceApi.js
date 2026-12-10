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

async function request(path, { method = 'GET', body, signal } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    signal,
    headers: { Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(data?.error ?? `HTTP ${res.status}`, res.status, data)
  return data
}

export const fetchReels = ({ signal } = {}) => request('/api/v2/reels', { signal }).then((d) => d.items)

export const fetchTelemetry = (reelId, { signal } = {}) =>
  request(`/api/v2/reels/${encodeURIComponent(reelId)}/telemetry`, { signal })

export const fetchBanComparison = (reelId, { signal } = {}) =>
  request(`/api/v2/reels/${encodeURIComponent(reelId)}/ban-comparison`, { signal })

export const fetchDrafts = ({ signal } = {}) => request('/api/v2/appeals/drafts', { signal }).then((d) => d.items)

export const stageAppealDraft = (draft, { signal } = {}) =>
  request('/api/v2/appeals/drafts', { method: 'POST', body: draft, signal })