import { useEffect } from 'react';
import { PostListSchema } from '@s3t/contracts';
import { api } from '../../lib/api';
import { useApi } from '../../lib/useApi';
import { usePulseDispatch, usePulseState } from '../../state/usePulse';
import styles from './Tracker.module.css';

export function FanFeed({ limit = 20 }: { limit?: number }) {
  const { feed } = usePulseState();
  const dispatch = usePulseDispatch();
  const [resource, retry] = useApi(`posts:${limit}`, (signal) => api.get(`/posts?limit=${limit}`, PostListSchema, { signal }));
  useEffect(() => {
    if (resource.status === 'ready') dispatch({ type: 'feed/loaded', posts: resource.data });
  }, [resource, dispatch]);

  if (resource.status === 'loading' && feed.length === 0) return <p role="status">Loading fan reactions…</p>;
  if (resource.status === 'error' && feed.length === 0) {
    return (
      <div className="status error" role="alert">
        <p>Could not load reactions: {resource.error.message}</p>
        <button type="button" onClick={retry}>
          Retry
        </button>
      </div>
    );
  }
  return (
    <ol className={styles.feed} aria-label="Fan reactions, newest first">
      {feed.slice(0, limit).map((post) => (
        <li key={post.clientRequestId} aria-busy={post.id.startsWith('pending-') || undefined}>
          <span className={styles.monogram} aria-hidden="true">
            {initials(post.authorName)}
          </span>
          <div>
            <p className={styles.author}>
              {post.authorName}
              <time className={styles.when} dateTime={post.createdAt}>
                {new Date(post.createdAt).toLocaleString()}
              </time>
              {post.id.startsWith('pending-') && <span className="hint"> sending…</span>}
            </p>
            <p className={styles.body}>{post.body}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

function initials(name: string) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '');
  return letters.join('') || '?';
}
