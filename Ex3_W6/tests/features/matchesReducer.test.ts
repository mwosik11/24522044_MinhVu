import { describe, expect, it } from 'vitest'
import { initialMatchesState, matchesReducer } from '../../src/features/matches/matchesReducer.ts'
import { match } from '../domain/fixtures.ts'

describe('matchesReducer', () => {
  it('moves from loading to ready with the loaded season', () => {
    const season = [match('0-1')]
    expect(matchesReducer(initialMatchesState, { type: 'loaded', matches: season })).toEqual({
      status: 'ready',
      matches: season,
    })
  })

  it('stores the error message on failure', () => {
    expect(matchesReducer(initialMatchesState, { type: 'failed', message: 'HTTP 500' })).toEqual({
      status: 'error',
      message: 'HTTP 500',
    })
  })

  it('appends an added match without mutating the previous state', () => {
    const first = match('0-1')
    const ready = matchesReducer(initialMatchesState, { type: 'loaded', matches: [first] })
    const second = match('1-2')
    const next = matchesReducer(ready, { type: 'added', match: second })
    expect(next).toEqual({ status: 'ready', matches: [first, second] })
    expect(ready).toEqual({ status: 'ready', matches: [first] })
  })

  it('ignores a duplicate id and adds that arrive before loading finishes', () => {
    const first = match('0-1')
    const ready = matchesReducer(initialMatchesState, { type: 'loaded', matches: [first] })
    expect(matchesReducer(ready, { type: 'added', match: first })).toBe(ready)
    expect(matchesReducer(initialMatchesState, { type: 'added', match: first })).toBe(initialMatchesState)
  })
})