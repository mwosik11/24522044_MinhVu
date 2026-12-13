import { describe, expect, it } from 'vitest'
import { MatchInputSchema, MatchListSchema, resultOf } from '../../src/domain/match.ts'

const valid = {
  kickoff: '2026-09-05',
  opponent: '  Eastbrook Athletic  ',
  venue: 'away',
  goalsFor: 0,
  goalsAgainst: 3,
}

describe('MatchInputSchema', () => {
  it('accepts a valid result and trims the opponent name', () => {
    const parsed = MatchInputSchema.parse(valid)
    expect(parsed.opponent).toBe('Eastbrook Athletic')
  })

  it('rejects a date that is not YYYY-MM-DD', () => {
    const result = MatchInputSchema.safeParse({ ...valid, kickoff: '05/09/2026' })
    expect(result.success).toBe(false)
  })

  it('rejects negative and fractional goals with readable messages', () => {
    const result = MatchInputSchema.safeParse({ ...valid, goalsFor: -1, goalsAgainst: 1.5 })
    expect(result.success).toBe(false)
    const messages = result.error?.issues.map((issue) => issue.message)
    expect(messages).toContain('Goals cannot be negative.')
    expect(messages).toContain('Goals must be a whole number.')
  })

  it('rejects a blank opponent after trimming', () => {
    const result = MatchInputSchema.safeParse({ ...valid, opponent: '   ' })
    expect(result.error?.issues[0]?.message).toBe('Enter the opponent name.')
  })

  it('rejects an unknown venue', () => {
    expect(MatchInputSchema.safeParse({ ...valid, venue: 'neutral' }).success).toBe(false)
  })
})

describe('MatchListSchema', () => {
  it('requires an id on stored matches', () => {
    expect(MatchListSchema.safeParse([valid]).success).toBe(false)
    expect(MatchListSchema.safeParse([{ ...valid, id: 'm01' }]).success).toBe(true)
  })
})

describe('resultOf', () => {
  it.each([
    [2, 1, 'W'],
    [1, 1, 'D'],
    [0, 3, 'L'],
  ] as const)('%i-%i is %s', (goalsFor, goalsAgainst, expected) => {
    expect(resultOf({ goalsFor, goalsAgainst })).toBe(expected)
  })
})