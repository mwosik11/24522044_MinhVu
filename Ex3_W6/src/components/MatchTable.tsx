import { type Match, resultOf } from '../domain/match.ts'
import { formatKickoff } from '../lib/formatDate.ts'
import { ResultBadge } from './ResultBadge.tsx'

interface MatchTableProps {
  matches: readonly Match[]
}

export function MatchTable({ matches }: MatchTableProps) {
  const newestFirst = matches.toSorted(
    (a, b) => b.kickoff.localeCompare(a.kickoff) || b.id.localeCompare(a.id),
  )

  return (
    <section className="card">
      <table className="results">
        <caption>All results, newest first</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Opponent</th>
            <th scope="col">Venue</th>
            <th scope="col">Score</th>
            <th scope="col">Result</th>
          </tr>
        </thead>
        <tbody>
          {newestFirst.map((match) => (
            <tr key={match.id}>
              <td>
                <time dateTime={match.kickoff}>{formatKickoff(match.kickoff)}</time>
              </td>
              <th scope="row">{match.opponent}</th>
              <td>{match.venue === 'home' ? 'Home' : 'Away'}</td>
              <td>
                {match.goalsFor}–{match.goalsAgainst}
              </td>
              <td>
                <ResultBadge result={resultOf(match)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}