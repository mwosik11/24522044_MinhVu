import type { TableRow } from '../domain/standings';
import { signed } from '../lib/format';

interface Props {
  table: TableRow[];
  focusTeamId: string;
  relegationSpots: number;
  league: string;
  round: number;
}

export function StandingsTable({ table, focusTeamId, relegationSpots, league, round }: Props) {
  const firstRelegated = table.length - relegationSpots + 1;
  return (
    <section className="card" aria-labelledby="table-title">
      <h2 id="table-title">Bảng xếp hạng</h2>
      {/* Focusable so keyboard users can scroll the table on narrow screens */}
      {/* eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex */}
      <div className="table-scroll" role="region" aria-label="Bảng xếp hạng, có thể cuộn ngang" tabIndex={0}>
        <table className="standings">
          <caption className="sr-only">
            {league}, sau vòng {round}. Ba đội cuối bảng xuống hạng.
          </caption>
          <thead>
            <tr>
              <th scope="col"><abbr title="Thứ hạng">#</abbr></th>
              <th scope="col" className="team-col">Đội</th>
              <th scope="col"><abbr title="Số trận">Tr</abbr></th>
              <th scope="col"><abbr title="Thắng">T</abbr></th>
              <th scope="col"><abbr title="Hòa">H</abbr></th>
              <th scope="col"><abbr title="Bại">B</abbr></th>
              <th scope="col"><abbr title="Hiệu số">HS</abbr></th>
              <th scope="col"><abbr title="Điểm">Đ</abbr></th>
            </tr>
          </thead>
          <tbody>
            {table.map((row) => {
              const focus = row.team.id === focusTeamId;
              const relegated = row.position >= firstRelegated;
              const secondFromBottom = row.position === table.length - 1;
              return (
                <tr
                  key={row.team.id}
                  className={[focus ? 'is-focus' : '', relegated ? 'is-relegated' : ''].join(' ').trim() || undefined}
                  aria-current={focus ? 'true' : undefined}
                  data-testid={`row-${row.team.id}`}
                >
                  <td>{row.position}</td>
                  <th scope="row" className="team-col">
                    {row.team.name}
                    {row.deducted > 0 ? <span className="muted"> (−{row.deducted} điểm phạt)</span> : null}
                    {secondFromBottom ? <span className="tag">Áp chót</span> : null}
                    {relegated ? <span className="sr-only"> — nhóm xuống hạng</span> : null}
                  </th>
                  <td>{row.played}</td>
                  <td>{row.won}</td>
                  <td>{row.drawn}</td>
                  <td>{row.lost}</td>
                  <td>{signed(row.goalDifference)}</td>
                  <td className="points">{row.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}