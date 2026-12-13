import { describe, expect, it, vi } from 'vitest'
import { z, ZodError } from 'zod'
import { fetchJson, HttpError } from '../../src/lib/fetchJson.ts'

const Schema = z.object({ name: z.string() })

function stubFetch(response: Response) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('fetchJson', () => {
  it('returns parsed data for a 2xx response', async () => {
    stubFetch(Response.json({ name: 'Man Dan FC' }))
    await expect(fetchJson('/team.json', Schema)).resolves.toEqual({ name: 'Man Dan FC' })
  })

  it('throws HttpError with the status instead of parsing a 404 body', async () => {
    stubFetch(new Response('<!doctype html><h1>Not found</h1>', { status: 404 }))
    const error: unknown = await fetchJson('/missing.json', Schema).catch((caught: unknown) => caught)
    expect(error).toBeInstanceOf(HttpError)
    expect(error).toMatchObject({ status: 404 })
  })

  it('throws a ZodError when the JSON has the wrong shape', async () => {
    stubFetch(Response.json({ name: 42 }))
    await expect(fetchJson('/team.json', Schema)).rejects.toBeInstanceOf(ZodError)
  })

  it('forwards the abort signal to fetch', async () => {
    const fetchMock = stubFetch(Response.json({ name: 'x' }))
    const controller = new AbortController()
    await fetchJson('/team.json', Schema, { signal: controller.signal })
    expect(fetchMock).toHaveBeenCalledWith('/team.json', { signal: controller.signal })
  })
})