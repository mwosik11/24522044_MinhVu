import type { LosingStreak } from '../domain/streak';
import type { Match, Team } from '../domain/schema';
import { OUTCOME_LABEL, OUTCOME_SHORT } from '../lib/labels';

interface Props {
  team: Team;
  streak: LosingStreak;
  liveMatch: Match | null;
}

export function StreakCard({ team, streak, liveMatch }: Props) {
  const { current, longest, form, provisional } = streak;
  return (
    <section className="card streak" aria-labelledby="streak-title">
      <h2 id="streak-title">Chuỗi thua liên tiếp</h2>
      <p className="streak__value" data-testid="streak-count">
        <span className="streak__number">{current.length}</span>
        <span className="streak__unit"> trận</span>
      </p>
      <p className="muted">
        {current.length === 0 ? `${team.name} không thua ở trận gần nhất.` : `${team.name} đã thua ${current.length} trận liên tiếp.`}{' '}
        Kỷ lục mùa này: {longest.length} trận.
      </p>

      {provisional && liveMatch ? (
        <p className="badge badge--live" data-testid="provisional">
          <span aria-hidden="true">● </span>
          Đang đá phút {liveMatch.minute ?? '?'}: nếu giữ tỉ số này, chuỗi thua sẽ là {provisional.length} trận.
        </p>
      ) : null}

      <h3 className="form__title">Phong độ 5 trận gần nhất</h3>
      {form.length === 0 ? (
        <p className="muted">Chưa có trận nào.</p>
      ) : (
        <ol className="form" aria-label="Cũ nhất đến mới nhất">
          {form.map((outcome, index) => (
            // a fixed five-slot timeline: the slot number is the identity
            <li key={index} className={`form__item form__item--${outcome}`}>
              <span aria-hidden="true">{OUTCOME_SHORT[outcome]}</span>
              <span className="sr-only">{OUTCOME_LABEL[outcome]}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}