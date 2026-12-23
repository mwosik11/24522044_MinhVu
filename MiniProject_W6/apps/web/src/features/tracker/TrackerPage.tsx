import { TrackerSchema } from '@s3t/contracts';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { usePulseState } from '../../state/usePulse';
import { Composer } from './Composer';
import { FanFeed } from './FanFeed';
import { LeagueTable } from './LeagueTable';
import { StreakSummary } from './StreakSummary';
import styles from './Tracker.module.css';

export function TrackerPage() {
  const { trackerVersion } = usePulseState();
  // A new streak snapshot from the Change Stream bumps trackerVersion → the table is refetched.
  const [tracker, retry] = useApi(`tracker:${trackerVersion}`, (signal) => api.get('/tracker', TrackerSchema, { signal }));
  return (
    <div className="stack">
      <header className="page-head">
        <h1>Man Dan FC crisis &amp; streak tracker</h1>
        <p>How long the run of defeats is, how close the drop is, and what the fans are saying.</p>
      </header>
      {tracker.status === 'loading' && <p role="status">Loading the league table…</p>}
      {tracker.status === 'error' && (
        <div className="status error" role="alert">
          <p>Could not load the tracker: {tracker.error.message}</p>
          <button type="button" onClick={retry}>
            Retry
          </button>
        </div>
      )}
      {tracker.status === 'ready' && (
        <>
          <StreakSummary tracker={tracker.data} />
          <LeagueTable tracker={tracker.data} />
        </>
      )}
      <section aria-labelledby="reactions-heading" className={styles.reactions}>
        <h2 id="reactions-heading">Matchday fan reactions</h2>
        <div className={styles.composerCol}>
          <Composer />
        </div>
        <div className={styles.feedCol}>
          <FanFeed />
        </div>
      </section>
    </div>
  );
}
