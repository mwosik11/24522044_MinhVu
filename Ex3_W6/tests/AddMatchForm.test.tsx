import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AddMatchForm } from '../src/components/AddMatchForm.tsx'
import type { Match } from '../src/domain/match.ts'

afterEach(() => {
  cleanup()
})

function setup() {
  const onAdd = vi.fn<(match: Match) => void>()
  const user = userEvent.setup()
  render(<AddMatchForm onAdd={onAdd} />)
  return { onAdd, user }
}

describe('AddMatchForm', () => {
  it('shows linked errors and focuses the first invalid field on an empty submit', async () => {
    const { onAdd, user } = setup()
    await user.click(screen.getByRole('button', { name: 'Record result' }))

    const kickoff = screen.getByLabelText('Kickoff date')
    expect(kickoff.getAttribute('aria-invalid')).toBe('true')
    expect(kickoff).toBe(document.activeElement)

    const describedBy = kickoff.getAttribute('aria-describedby')
    expect(describedBy).not.toBeNull()
    expect(document.getElementById(describedBy ?? '')?.textContent).toBe('Enter the kickoff date.')

    expect(screen.getByLabelText('Opponent').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getAllByText('Goals must be a whole number.')).toHaveLength(2)
    expect(onAdd).not.toHaveBeenCalled()
  })

  it('records a valid result, announces it and resets the form', async () => {
    const { onAdd, user } = setup()
    await user.type(screen.getByLabelText('Kickoff date'), '2026-10-03')
    await user.type(screen.getByLabelText('Opponent'), '  Harbor City ')
    await user.selectOptions(screen.getByLabelText('Venue'), 'away')
    await user.type(screen.getByLabelText('Man Dan FC goals'), '1')
    await user.type(screen.getByLabelText('Opponent goals'), '3')
    await user.click(screen.getByRole('button', { name: 'Record result' }))

    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(onAdd.mock.calls[0]?.[0]).toMatchObject({
      kickoff: '2026-10-03',
      opponent: 'Harbor City',
      venue: 'away',
      goalsFor: 1,
      goalsAgainst: 3,
    })
    expect(onAdd.mock.calls[0]?.[0].id).toMatch(/^[0-9a-f-]{36}$/)
    expect(screen.getByRole('status').textContent).toBe('Recorded a loss against Harbor City.')
    expect(screen.getByLabelText<HTMLInputElement>('Opponent').value).toBe('')
  })

  it('clears an error once the field becomes valid', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Record result' }))
    await user.type(screen.getByLabelText('Opponent'), 'Kingsway Town')
    await user.click(screen.getByRole('button', { name: 'Record result' }))
    expect(screen.getByLabelText('Opponent').getAttribute('aria-invalid')).toBeNull()
    expect(screen.queryByText('Enter the opponent name.')).toBeNull()
  })
})