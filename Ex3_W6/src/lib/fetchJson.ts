import type { z } from 'zod'

/** Thrown when the server answers with a non-2xx status. */
export class HttpError extends Error {
  readonly status: number

  constructor(status: number, url: string) {
    super(`Request to ${url} failed with HTTP ${String(status)}`)
    this.name = 'HttpError'
    this.status = status
  }
}

/**
 * Fetches JSON and validates it with a Zod schema.
 *
 * `fetch` only rejects on network failure: a 404 or 500 still resolves.
 * Checking `response.ok` first stops an HTML error page from being parsed
 * as data, and the schema stops a wrong shape from reaching the UI.
 */
export async function fetchJson<Schema extends z.ZodType>(
  url: string,
  schema: Schema,
  init?: RequestInit,
): Promise<z.infer<Schema>> {
  const response = await fetch(url, init)
  if (!response.ok) {
    throw new HttpError(response.status, url)
  }
  const body: unknown = await response.json()
  return schema.parse(body)
}