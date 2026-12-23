import { useState } from 'react';
import { ReelListSchema, type Reel } from '@s3t/contracts';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { ReelPlayer } from './ReelPlayer';
import { UploadReel } from './UploadReel';
import styles from './Reels.module.css';

export function ReelsPage() {
  const [reels, retry] = useApi('reels', (signal) => api.get('/reels?limit=12', ReelListSchema, { signal }));
  const [mine, setMine] = useState<Reel[]>([]);
  const list = reels.status === 'ready' ? [...mine, ...reels.data.filter((r) => !mine.some((m) => m.id === r.id))] : mine;
  return (
    <div className="stack">
      <header className="page-head">
        <h1>Handcam POV reels</h1>
        <p>Each player counts the frames your browser really shows against the 60 fps target, and the ring follows the camera recoil.</p>
      </header>
      {reels.status === 'loading' && <p role="status">Loading reels…</p>}
      {reels.status === 'error' && (
        <div className="status error" role="alert">
          <p>Could not load reels: {reels.error.message}</p>
          <button type="button" onClick={retry}>
            Retry
          </button>
        </div>
      )}
      <div className={styles.layout}>
        <div className={styles.grid}>
          {reels.status === 'ready' && list.length === 0 && <p className="card">No reels yet. Upload the first Handcam clip.</p>}
          {list.map((reel) => (
            <ReelPlayer key={reel.id} reel={reel} />
          ))}
        </div>
        <div className={styles.side}>
          <UploadReel onCreated={(reel) => setMine((current) => [reel, ...current])} />
        </div>
      </div>
    </div>
  );
}
