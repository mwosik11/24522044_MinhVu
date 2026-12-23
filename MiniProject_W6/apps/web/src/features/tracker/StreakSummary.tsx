import type { Tracker } from '@s3t/contracts';
import styles from './Tracker.module.css';

function deltaText(delta: number) {
  if (delta > 0) return `up ${delta} place${delta === 1 ? '' : 's'}`;
  if (delta < 0) return `down ${-delta} place${delta === -1 ? '' : 's'}`;
  return 'no change';
}

/** The streak drawn as a football form guide: one "L" tile per defeat (decorative; the number says it). */
export function FormGuide({ streak }: { streak: number }) {
  if (streak === 0) return null;
  return (
    <ol className={styles.form} aria-hidden="true">
      {Array.from({ length: Math.min(streak, 10) }, (_, index) => (
        <li key={index}>L</li>
      ))}
    </ol>
  );
}

/** Stadium-scoreboard summary: the streak is the one big number on the page; the facts sit beside it. */
export function StreakSummary({ tracker }: { tracker: Tracker }) {
  const gap = tracker.pointsAboveSecondFromBottom;
  return (
    <section aria-labelledby="streak-heading" className={`${styles.board} on-ink`}>
      <h2 id="streak-heading" className="visually-hidden">
        {tracker.teamName} crisis summary
      </h2>
      <div className={styles.counter} aria-live="polite">
        <span className={styles.big}>{tracker.losingStreak}</span>
        <span className={styles.counterLabel}>consecutive {tracker.losingStreak === 1 ? 'defeat' : 'defeats'}</span>
        <FormGuide streak={tracker.losingStreak} />
      </div>
      <dl className={styles.facts}>
        <div>
          <dt>Position</dt>
          <dd>
            {tracker.position} of {tracker.table.length} ({deltaText(tracker.positionDelta)})
          </dd>
        </div>
        <div>
          <dt>Second from bottom</dt>
          <dd>
            {tracker.secondFromBottom.name} on {tracker.secondFromBottom.points} pts
          </dd>
        </div>
        <div>
          <dt>Gap</dt>
          <dd>{gap === 0 ? 'Level on points' : gap > 0 ? `${gap} pts above` : `${-gap} pts below`}</dd>
        </div>
        {tracker.lastMatch && (
          <div>
            <dt>Last match</dt>
            <dd>
              {tracker.teamName} {tracker.lastMatch.goalsFor}–{tracker.lastMatch.goalsAgainst} {tracker.lastMatch.opponentName}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}
