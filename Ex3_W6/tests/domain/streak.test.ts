import { describe, expect, it } from 'vitest'
import { buildStreakReport } from '../../src/domain/streak.ts'
import { match } from './fixtures.ts'

describe('buildStreakReport', () => {
  it('returns zeros for an empty season', () => {
    expect(buildStreakReport([])).toEqual({
      played: 0,
      record: { W: 0, D: 0, L: 0 },
      currentLosing: 0,
      longestLosing: 0,
      currentWinless: 0,
      form: [],
    })
  })

  it('counts the current losing streak from the most recent match', () => {
    const report = buildStreakReport([match('2-1'), match('0-1'), match('1-3'), match('0-2')])
    expect(report.currentLosing).toBe(3)
    expect(report.longestLosing).toBe(3)
  })

  it('resets the current losing streak after a draw but keeps the winless run', () => {
    const report = buildStreakReport([match('0-1'), match('0-2'), match('1-1')])
    expect(report.currentLosing).toBe(0)
    expect(report.currentWinless).toBe(3)
    expect(report.longestLosing).toBe(2)
  })

  it('remembers the longest losing streak after it ends', () => {
    const report = buildStreakReport([
      match('0-1'),
      match('0-1'),
      match('0-1'),
      match('2-0'),
      match('0-1'),
    ])
    expect(report.longestLosing).toBe(3)
    expect(report.currentLosing).toBe(1)
  })

  it('tallies the record and keeps only the last five results as form', () => {
    const report = buildStreakReport([
      match('3-0'),
      match('1-1'),
      match('0-1'),
      match('2-1'),
      match('0-4'),
      match('0-2'),
    ])
    expect(report.played).toBe(6)
    expect(report.record).toEqual({ W: 2, D: 1, L: 3 })
    expect(report.form.map((entry) => entry.result)).toEqual(['D', 'L', 'W', 'L', 'L'])
    expect(report.form.every((entry) => entry.id.length > 0)).toBe(true)
  })

  it('does not mutate its input', () => {
    const season = Object.freeze([match('0-1'), match('1-0')])
    expect(() => buildStreakReport(season)).not.toThrow()
  })
})