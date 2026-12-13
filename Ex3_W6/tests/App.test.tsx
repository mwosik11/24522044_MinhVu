import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../src/App.tsx'
import { match } from './domain/fixtures.ts'

afterEach(() => {
  cleanup()
})

function serve(response: Response) {
  vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockResolvedValue(response))
}

describe('App', () => {
  it('renders a single level-one heading', () => {
    serve(Response.json([]))
    render(<App />)
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  })

  it('shows the current losing streak once the season loads', async () => {
    serve(Response.json([match('2-0'), match('0-1'), match('1-3')]))
    render(<App />)
    const label = await screen.findByText('Current losing streak')
    expect(label.nextElementSibling?.textContent).toBe('2')
    expect(screen.getByRole('table', { name: 'All results, newest first' })).toBeDefined()
  })

  it('shows an alert instead of a blank page when the data request fails', async () => {
    serve(new Response('Server error', { status: 500 }))
    render(<App />)
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('HTTP 500')
  })
})