import type { FeedPost } from '../types/post';

interface PostCardProps {
  post: FeedPost;
  currentUid: string | null;
  onRetry: () => void;
  onDiscard: () => void;
}

export function PostCard({ post, currentUid, onRetry, onDiscard }: PostCardProps) {
  const isPending = post.syncState === 'pending';
  const statusLabel = post.needsAttention
    ? 'Rejected — needs attention'
    : post.lastSyncError
      ? 'Pending Sync — retry needed'
      : 'Pending Sync';

  return (
    <article
      className={`post-card${isPending ? ' post-card--pending' : ''}${post.needsAttention ? ' post-card--rejected' : ''}`}
      aria-labelledby={`post-${post.clientRequestId}`}
      data-sync-state={post.syncState ?? 'synced'}
    >
      <header className="post-card__header">
        <p className="post-card__author">{post.authorUid === currentUid || post.authorUid === 'local-user' ? 'You' : post.authorUid}</p>
        <time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleString()}</time>
      </header>
      <p className="post-card__caption" id={`post-${post.clientRequestId}`}>{post.caption}</p>
      <footer className="post-card__footer">
        {isPending ? (
          <>
            <span className={`sync-status ${post.needsAttention ? 'sync-status--error' : 'sync-status--pending'}`}>
              <span className="status-dot" aria-hidden="true" />
              {statusLabel}
            </span>
            {post.inOutbox && (
              <span className="post-card__actions">
                <button className="button button--quiet button--small" type="button" onClick={onRetry}>
                  Retry sync
                </button>
                <button className="button button--quiet button--small" type="button" onClick={onDiscard}>
                  Discard
                </button>
              </span>
            )}
          </>
        ) : (
          <span className="sync-status sync-status--synced">
            <span className="status-dot" aria-hidden="true" />
            Synchronized
          </span>
        )}
      </footer>
      {post.lastSyncError && <p className="post-card__error">Last attempt: {post.lastSyncError}</p>}
    </article>
  );
}
