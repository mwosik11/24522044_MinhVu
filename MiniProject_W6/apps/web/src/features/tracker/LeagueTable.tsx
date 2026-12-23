import type { Tracker } from '@s3t/contracts';
import styles from './Tracker.module.css';

/** Semantic data table: caption, column headers with scope, relegation rows announced in text (not colour only). */
export function LeagueTable({ tracker }: { tracker: Tracker }) {
  const zoneStart = tracker.table.length - tracker.relegationZoneSize + 1;
  return (
    // A horizontally scrollable region must be keyboard-focusable (WCAG 2.1.1, axe scrollable-region-focusable).
    // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex
    <div className={styles.tableWrap} tabIndex={0} role="region" aria-label="League table, scrollable">
      <table className={styles.table}>
        <caption>League table — bottom {tracker.relegationZoneSize} are relegated</caption>
        <thead>
          <tr>
            <th scope="col">Pos</th>
            <th scope="col">Team</th>
            <th scope="col">P</th>
            <th scope="col">W</th>
            <th scope="col">D</th>
            <th scope="col">L</th>
            <th scope="col">GD</th>
            <th scope="col" className={styles.pts}>Pts</th>
          </tr>
        </thead>
        <tbody>
          {tracker.table.map((row) => {
            const relegated = row.position >= zoneStart;
            const tracked = row.teamId === tracker.teamId;
            return (
              <tr
                key={row.teamId}
                className={[relegated ? styles.relegated : '', row.position === zoneStart ? styles.zoneLine : '', tracked ? styles.tracked : ''].join(' ')}
                aria-current={tracked ? 'true' : undefined}
              >
                <td className={styles.pos}>{row.position}</td>
                <th scope="row">
                  <span className={styles.team}>{row.name}</span>
                  {relegated && <span className={styles.tag}> Relegation zone</span>}
                  {row.position === tracker.table.length - 1 && <span className={styles.tag}> Second from bottom</span>}
                </th>
                <td>{row.played}</td>
                <td>{row.won}</td>
                <td>{row.drawn}</td>
                <td>{row.lost}</td>
                <td>{row.goalDifference > 0 ? `+${row.goalDifference}` : row.goalDifference}</td>
                <td className={styles.pts}>{row.points}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
