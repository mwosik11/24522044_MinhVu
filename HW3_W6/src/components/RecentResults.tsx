import type { ResultLine } from '../domain/dashboard';
import type { Match, Team } from '../domain/schema';
import { formatMatchDate, formatTime } from '../lib/format';
import { OUTCOME_LABEL, OUTCOME_SHORT } from '../lib/labels';

interface Props {
  team: Team;
  recent: ResultLine[];
  nextMatch: Match | null;
  teamById: Map<string, Team>;
}

export function RecentResults({ team, recent, nextMatch, teamById }: Props) {
  return (
    <section className="card" aria-labelledby="results-title">
      <h2 id="results-title">Kết quả gần đây</h2>
      <ol className="results">
        {recent.map(({ match, opponent, home, outcome, scoreFor, scoreAgainst }) => (
          <li key={match.id} className="results__item">
            <span className={`pill pill--${outcome}`}>
              <span aria-hidden="true">{OUTCOME_SHORT[outcome]}</span>
              <span className="sr-only">{OUTCOME_LABEL[outcome]}</span>
            </span>
            <span>
              {home ? 'Sân nhà' : 'Sân khách'} vs {opponent.name}
            </span>
            <span className="score">
              {scoreFor}–{scoreAgainst}
            </span>
            <time className="muted" dateTime={match.kickoff}>
              {formatMatchDate(match.kickoff)}
              {match.status === 'awarded' ? ' (xử thắng/thua)' : ''}
            </time>
          </li>
        ))}
      </ol>
      {nextMatch ? (
        <p className="muted">
          Trận tới: {team.name} vs{' '}
          {teamById.get(nextMatch.homeId === team.id ? nextMatch.awayId : nextMatch.homeId)?.name ?? '?'},{' '}
          <time dateTime={nextMatch.kickoff}>
            {formatMatchDate(nextMatch.kickoff)} {formatTime(nextMatch.kickoff)}
          </time>
          .
        </p>
      ) : null}
    </section>
  );
}