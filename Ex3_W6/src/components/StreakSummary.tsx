import { useId } from 'react'
import { FORM_LENGTH, type StreakReport } from '../domain/streak.ts'
import { ResultBadge } from './ResultBadge.tsx'

interface StreakSummaryProps {
  report: StreakReport
}

export function StreakSummary({ report }: StreakSummaryProps) {
  const headingId = useId()
  const formHeadingId = useId()
  const { record } = report

  return (
    <section className="card" aria-labelledby={headingId}>
      <h2 id={headingId}>Season at a glance</h2>
      <dl className="stats">
        <div className="stat stat-alert">
          <dt>Current losing streak</dt>
          <dd>{report.currentLosing}</dd>
        </div>
        <div className="stat">
          <dt>Longest losing streak</dt>
          <dd>{report.longestLosing}</dd>
        </div>
        <div className="stat">
          <dt>Matches without a win</dt>
          <dd>{report.currentWinless}</dd>
        </div>
        <div className="stat">
          <dt>Record (W–D–L)</dt>
          <dd>
            {record.W}–{record.D}–{record.L}
          </dd>
        </div>
      </dl>

      <h3 id={formHeadingId}>Last {FORM_LENGTH} results, oldest first</h3>
      {report.form.length === 0 ? (
        <p>No matches played yet.</p>
      ) : (
        <ol className="form-guide" aria-labelledby={formHeadingId}>
          {report.form.map((entry) => (
            <li key={entry.id}>
              <ResultBadge result={entry.result} compact />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}