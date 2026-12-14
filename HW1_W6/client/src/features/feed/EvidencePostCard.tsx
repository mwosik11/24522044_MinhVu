import { useId, useState } from 'react';
import type { FeedItem } from '../../types/post';
import { formatAbsolute, formatRelative } from '../../lib/format';
import styles from './EvidencePostCard.module.css';

interface Props {
  item: FeedItem;
  onRetry?: (clientRequestId: string) => void;
  onDismiss?: (clientRequestId: string) => void;
}

export function EvidencePostCard({ item, onRetry, onDismiss }: Props) {
  const { post, sync } = item;
  const headingId = useId();
  const [liked, setLiked] = useState(false);
  const [verified, setVerified] = useState(false);
  const [shareStatus, setShareStatus] = useState('');

  const isConfirmed = sync === 'confirmed';
  const imageSrc = isConfirmed ? post.mediaUrl : (item.previewUrl ?? post.mediaUrl);
  const requestId = post.clientRequestId;

  async function share() {
    const url = post.mediaUrl;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: `Bằng chứng từ ${post.username}`, text: post.caption, url });
        setShareStatus('Đã mở bảng chia sẻ.');
      } else {
        await navigator.clipboard.writeText(url);
        setShareStatus('Đã sao chép liên kết ảnh.');
      }
    } catch (err) {
      if ((err as DOMException).name !== 'AbortError') setShareStatus('Không chia sẻ được, hãy thử lại.');
    }
  }

  return (
    <article
      className={styles.card}
      aria-labelledby={headingId}
      aria-busy={sync === 'pending'}
      data-sync={sync}
    >
      <header className={styles.header}>
        {post.authorPhotoUrl ? (
          <img
            className={styles.avatar}
            src={post.authorPhotoUrl}
            alt=""
            width={40}
            height={40}
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className={styles.avatarFallback} aria-hidden="true">
            {post.username.charAt(0).toUpperCase()}
          </span>
        )}
        <div className={styles.meta}>
          <h3 id={headingId} className={styles.author}>
            {post.username}
          </h3>
          <time dateTime={post.createdAt} title={formatAbsolute(post.createdAt)} className={styles.time}>
            {formatRelative(post.createdAt)}
          </time>
        </div>
        {verified && <span className={styles.badge}>Đã xác minh</span>}
      </header>

      <figure className={styles.figure}>
        <img
          className={styles.media}
          src={imageSrc}
          alt={`Ảnh bằng chứng: ${post.caption}`}
          width={800}
          height={600}
          loading="lazy"
          decoding="async"
        />
        <figcaption className={styles.caption}>{post.caption}</figcaption>
      </figure>

      {sync === 'pending' && (
        <p className={styles.syncNote} role="status">
          Đang đăng bài…
        </p>
      )}

      {sync === 'failed' && requestId && (
        <div className={styles.failure} role="alert">
          <p>Đăng thất bại: {item.errorMessage ?? 'lỗi không xác định'}</p>
          <div className={styles.failureActions}>
            <button type="button" className={styles.action} onClick={() => onRetry?.(requestId)}>
              Thử lại
            </button>
            <button type="button" className={styles.action} onClick={() => onDismiss?.(requestId)}>
              Bỏ bài này
            </button>
          </div>
        </div>
      )}

      {isConfirmed && (
        <footer className={styles.actions}>
          <button
            type="button"
            className={styles.action}
            aria-pressed={liked}
            aria-label={`${liked ? 'Bỏ thích' : 'Thích'} bài đăng của ${post.username}`}
            onClick={() => setLiked((v) => !v)}
          >
            <span aria-hidden="true">{liked ? '♥' : '♡'}</span> Thích
          </button>
          <button
            type="button"
            className={styles.action}
            aria-pressed={verified}
            aria-label={`${verified ? 'Bỏ xác minh' : 'Xác minh'} bằng chứng của ${post.username}`}
            onClick={() => setVerified((v) => !v)}
          >
            <span aria-hidden="true">{verified ? '✔' : '☐'}</span> {verified ? 'Đã xác minh' : 'Xác minh'}
          </button>
          <button
            type="button"
            className={styles.action}
            aria-label={`Chia sẻ bằng chứng của ${post.username}`}
            onClick={() => void share()}
          >
            <span aria-hidden="true">↗</span> Chia sẻ
          </button>
          <p className={styles.shareStatus} role="status">
            {shareStatus}
          </p>
        </footer>
      )}
    </article>
  );
}