import type { FeedState } from './feedReducer';
import { EvidencePostCard } from './EvidencePostCard';
import styles from './PostStream.module.css';

interface Props {
  state: FeedState;
  onReload: () => void;
  onRetry: (clientRequestId: string) => void;
  onDismiss: (clientRequestId: string) => void;
}

export function PostStream({ state, onReload, onRetry, onDismiss }: Props) {
  const { status, items, error } = state;

  return (
    <section className={styles.stream} aria-labelledby="stream-heading">
      <h2 id="stream-heading" className={styles.heading}>
        Bảng tin bằng chứng
      </h2>

      {status === 'loading' && items.length === 0 && (
        <ul className={styles.list} aria-busy="true" aria-label="Đang tải bảng tin">
          {[0, 1].map((n) => (
            <li key={n} className={styles.skeleton} />
          ))}
        </ul>
      )}

      {status === 'error' && (
        <div role="alert" className={styles.error}>
          <p>Không tải được bảng tin: {error}</p>
          <button type="button" className={styles.retry} onClick={onReload}>
            Tải lại
          </button>
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <p className={styles.empty}>Chưa có bằng chứng nào. Hãy là người đầu tiên đóng góp!</p>
      )}

      {items.length > 0 && (
        <ol className={styles.list} aria-label="Danh sách bằng chứng, mới nhất trước">
          {items.map((item) => (
            <li key={item.post._id}>
              <EvidencePostCard item={item} onRetry={onRetry} onDismiss={onDismiss} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}