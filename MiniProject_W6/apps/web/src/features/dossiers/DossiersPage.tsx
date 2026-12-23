import { Link } from 'react-router';
import { DossierListSchema } from '@s3t/contracts';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { usePulseState } from '../../state/usePulse';
import { StatusChip } from './StatusChip';
import styles from './Dossiers.module.css';

export function DossiersPage() {
  const [dossiers, retry] = useApi('dossiers', (signal) => api.get('/dossiers', DossierListSchema, { signal }));
  const { signatures } = usePulseState();
  return (
    <div className="stack">
      <header className="page-head">
        <h1>Verified civic dossiers</h1>
        <p>Neighbourhood issues documented with evidence. Open a dossier to add a source or sign its petition.</p>
      </header>
      {dossiers.status === 'loading' && <p role="status">Loading dossiers…</p>}
      {dossiers.status === 'error' && (
        <div className="status error" role="alert">
          <p>Could not load dossiers: {dossiers.error.message}</p>
          <button type="button" onClick={retry}>
            Retry
          </button>
        </div>
      )}
      {dossiers.status === 'ready' && (
        <ul className={styles.cases}>
          {dossiers.data.map((dossier) => {
            const petition = dossier.petition;
            const count = petition ? Math.max(petition.signatures, signatures[petition.id] ?? 0) : 0;
            return (
              <li key={dossier.id} className={styles.case}>
                <p className={styles.caseMeta}>
                  <StatusChip status={dossier.status} />
                  <span className="hint">
                    {dossier.evidenceCount} evidence {dossier.evidenceCount === 1 ? 'item' : 'items'}
                  </span>
                </p>
                <h2>
                  <Link to={`/dossier/${dossier.id}`}>{dossier.title}</Link>
                </h2>
                <p>{dossier.summary}</p>
                {petition && (
                  <div className={styles.meter}>
                    <progress max={petition.goal} value={Math.min(count, petition.goal)} aria-label={`${petition.title}: ${count} of ${petition.goal} signatures`} />
                    <span className="hint">
                      {count.toLocaleString()} / {petition.goal.toLocaleString()} signatures
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
