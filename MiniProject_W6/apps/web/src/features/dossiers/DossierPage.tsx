import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { DossierSchema, SlugSchema, type Evidence } from '@s3t/contracts';
import { ApiRequestError, api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { EvidenceForm } from './EvidenceForm';
import { PetitionCard } from './PetitionCard';
import { StatusChip } from './StatusChip';
import styles from './Dossiers.module.css';

/** Dynamic dossier route (/dossier/:id): the id is validated before any request is made. */
export function DossierPage() {
  const { id = '' } = useParams();
  const valid = SlugSchema.safeParse(id).success;
  const [dossier, retry] = useApi(`dossier:${id}`, (signal) => (valid ? api.get(`/dossiers/${encodeURIComponent(id)}`, DossierSchema, { signal }) : Promise.reject(new ApiRequestError('Dossier not found', 404))));
  const [added, setAdded] = useState<Evidence[]>([]);

  if (dossier.status === 'loading') return <p role="status">Loading dossier…</p>;
  if (dossier.status === 'error') {
    const notFound = dossier.error instanceof ApiRequestError && dossier.error.status === 404;
    return (
      <div className="stack">
        <h1>{notFound ? 'Dossier not found' : 'Could not load this dossier'}</h1>
        {!notFound && (
          <button type="button" onClick={retry}>
            Retry
          </button>
        )}
        <Link to="/dossiers">Back to all dossiers</Link>
      </div>
    );
  }
  const data = dossier.data;
  const evidence = [...added, ...data.evidence.filter((item) => !added.some((a) => a.id === item.id))];
  return (
    <div className={styles.detail}>
      <div className={styles.lead}>
        <p className={styles.back}>
          <Link to="/dossiers">All dossiers</Link>
        </p>
        <p className={styles.caseMeta}>
          <StatusChip status={data.status} />
          <span className="hint">Opened {new Date(data.createdAt).toLocaleDateString()}</span>
        </p>
        <h1>{data.title}</h1>
        <p className={styles.summary}>{data.summary}</p>
      </div>
      {data.petition && (
        <aside className={styles.aside} aria-label="Petition">
          <PetitionCard petition={data.petition} />
        </aside>
      )}
      <section aria-labelledby="evidence-heading" className={styles.evidence}>
        <h2 id="evidence-heading">Evidence ({evidence.length})</h2>
        {evidence.length === 0 ? (
          <p className="card">No evidence yet. Add the first document, photo or testimony below.</p>
        ) : (
          <ul className={styles.items}>
            {evidence.map((item) => (
              <li key={item.id}>
                <span className={styles.kind}>{KIND[item.kind]}</span>
                <div>
                  <p className={styles.itemTitle}>{item.title}</p>
                  <p className={styles.itemMeta}>
                    <a href={item.sourceUrl} rel="noopener noreferrer nofollow" target="_blank">
                      Open source<span className="visually-hidden"> for {item.title} (opens in a new tab)</span>
                    </a>
                    <span className={item.verified ? styles.verified : styles.pending}>{item.verified ? 'Verified' : 'Awaiting verification'}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {data.status !== 'closed' && <EvidenceForm dossierId={data.id} onAdded={(item) => setAdded((current) => [item, ...current])} />}
      </section>
    </div>
  );
}

const KIND: Record<Evidence['kind'], string> = { document: 'Document', image: 'Image', video: 'Video', testimony: 'Testimony' };
