import { Link } from 'react-router';
import { DossierListSchema, TrackerSchema } from '@s3t/contracts';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { usePulseState } from '../../state/usePulse';
import { FanFeed } from '../tracker/FanFeed';
import { FormGuide } from '../tracker/StreakSummary';
import trackerStyles from '../tracker/Tracker.module.css';
import styles from './Home.module.css';

export function HomePage() {
  const { trackerVersion, signatures } = usePulseState();
  const [tracker] = useApi(`home-tracker:${trackerVersion}`, (signal) => api.get('/tracker', TrackerSchema, { signal }));
  const [dossiers] = useApi('home-dossiers', (signal) => api.get('/dossiers', DossierListSchema, { signal }));
  return (
    <div className="stack">
      <header className="page-head">
        <h1>S3T Pulse — Verified Civic &amp; Media Hub</h1>
        <p>Two live storylines: civic dossiers backed by evidence and Handcam reels, and the Man Dan FC crisis tracker.</p>
      </header>

      <div className={styles.front}>
        <section className={`${styles.club} on-ink`} aria-labelledby="home-tracker">
          <h2 id="home-tracker">Man Dan FC</h2>
          {tracker.status === 'ready' ? (
            <>
              <p className={styles.score}>
                <span className={trackerStyles.big}>{tracker.data.losingStreak}</span>
                <span className={styles.scoreLabel}>straight defeats</span>
              </p>
              <FormGuide streak={tracker.data.losingStreak} />
              <p className={styles.standing}>
                {tracker.data.position}
                {ordinal(tracker.data.position)} of {tracker.data.table.length}, {pointsGap(tracker.data.pointsAboveSecondFromBottom)} the second-from-bottom side
              </p>
            </>
          ) : (
            <p role="status">{tracker.status === 'loading' ? 'Loading…' : 'Tracker unavailable'}</p>
          )}
          <Link to="/tracker" className="button primary">
            Open the crisis tracker
          </Link>
        </section>

        <section className="card" data-track="civic" aria-labelledby="home-dossiers">
          <h2 id="home-dossiers">Open petitions</h2>
          {dossiers.status === 'ready' ? (
            <ul className={styles.petitions}>
              {dossiers.data
                .filter((d) => d.petition)
                .map((d) => {
                  const petition = d.petition;
                  if (!petition) return null;
                  const count = Math.max(petition.signatures, signatures[petition.id] ?? 0);
                  return (
                    <li key={d.id}>
                      <Link to={`/dossier/${d.id}`}>{petition.title}</Link>
                      <progress max={petition.goal} value={Math.min(count, petition.goal)} aria-label={`${petition.title}: ${count} of ${petition.goal} signatures`} />
                      <span className="hint">
                        {count.toLocaleString()} of {petition.goal.toLocaleString()} signatures
                      </span>
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p role="status">{dossiers.status === 'loading' ? 'Loading…' : 'Dossiers unavailable'}</p>
          )}
        </section>

        <section className="card" data-track="civic" aria-labelledby="home-reels">
          <h2 id="home-reels">Handcam reels</h2>
          <p>First-person clips filmed at 60 fps. Each player shows the frame rate it really reaches and the camera recoil.</p>
          <Link to="/reels" className="button">
            Watch reels
          </Link>
        </section>
      </div>

      <section aria-labelledby="home-feed" className={styles.feed}>
        <h2 id="home-feed">Latest fan reactions</h2>
        <FanFeed limit={5} />
      </section>
    </div>
  );
}

function pointsGap(gap: number) {
  if (gap === 0) return 'level on points with';
  return gap > 0 ? `${gap} pts above` : `${-gap} pts below`;
}

function ordinal(n: number) {
  const tens = n % 100;
  if (tens >= 11 && tens <= 13) return 'th';
  return ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th';
}
