import { useOptimistic, useRef, useState, useTransition, type FormEvent } from 'react';
import { AuthPanel } from './components/AuthPanel';
import { PostCard } from './components/PostCard';
import { usePostFeed, type PostFeedDependencies } from './hooks/usePostFeed';
import { useSession } from './hooks/useSession';
import { mergeFeedPost } from './lib/feedMerge';
import type { FeedPost } from './types/post';

function createPendingPost(caption: string, clientRequestId: string, createdAt: string, authorUid: string): FeedPost {
  return {
    _id: `local:${clientRequestId}`,
    authorUid,
    clientRequestId,
    caption,
    mediaUrl: null,
    createdAt,
    syncState: 'pending',
  };
}

export default function App({ dependencies }: { dependencies?: PostFeedDependencies } = {}) {
  const session = useSession();
  const currentUid = dependencies?.currentUid !== undefined ? dependencies.currentUid : session.user?.uid ?? null;
  const { posts, publish, retrySync, discard, isLoading, queueCount, notice, feedError, realtimeEnabled } = usePostFeed({ ...dependencies, currentUid });
  const [optimisticPosts, addOptimisticPost] = useOptimistic<FeedPost[], FeedPost>(posts, mergeFeedPost);
  const [isPending, startTransition] = useTransition();
  const [caption, setCaption] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedCaption = caption.trim();
    if (!normalizedCaption || !currentUid || submittingRef.current) return;

    submittingRef.current = true;
    const clientRequestId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const optimisticPost = createPendingPost(normalizedCaption, clientRequestId, createdAt, currentUid);
    setCaption('');
    setComposerError(null);

    startTransition(async () => {
      addOptimisticPost(optimisticPost);
      try {
        await publish({ clientRequestId, caption: normalizedCaption, mediaUrl: null }, createdAt);
      } catch (error) {
        // Permanent failure: useOptimistic drops the card when this transition ends (rollback),
        // so give the text back to the user together with an explicit error banner.
        setCaption(normalizedCaption);
        setComposerError(error instanceof Error ? error.message : 'The post could not be published.');
      } finally {
        submittingRef.current = false;
      }
    });
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#feed" aria-label="Bonus 1 home">
          <span className="brand__mark" aria-hidden="true">B1</span>
          <span>Reliable Feed</span>
        </a>
        <p className="topbar__lab">UIT · LAB 6 · BONUS 1</p>
      </header>

      <section className="hero" aria-labelledby="page-title">
        <p className="eyebrow">CONCURRENCY ENGINEERING</p>
        <h1 id="page-title">Publish now. Sync reliably.</h1>
        <p className="hero__description">
          An offline-aware feed demonstrating React optimistic updates, MongoDB idempotency,
          and Pusher event deduplication.
        </p>
        <ul className="feature-list" aria-label="Implemented mechanisms">
          <li><span aria-hidden="true">✓</span> Optimistic UI</li>
          <li><span aria-hidden="true">✓</span> Idempotent writes</li>
          <li><span aria-hidden="true">✓</span> Offline outbox</li>
        </ul>
      </section>

      <section className="workspace" aria-label="Community feed workspace">
        <section className="composer-panel" aria-labelledby="composer-title">
          <div className="section-heading">
            <div>
              <p className="eyebrow">NEW UPDATE</p>
              <h2 id="composer-title">Create a post</h2>
            </div>
            <span className="request-badge">UUID per submission</span>
          </div>
          {!dependencies && (
            <AuthPanel
              mode={session.mode}
              ready={session.ready}
              user={session.user}
              firebaseConfigured={session.firebaseConfigured}
              onSignIn={session.signIn}
              onSignOut={session.signOut}
            />
          )}
          <form onSubmit={handleSubmit}>
            <label htmlFor="post-caption">What's happening?</label>
            <textarea
              id="post-caption"
              name="caption"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              placeholder="Share an update with the community…"
              maxLength={500}
              rows={4}
              required
            />
            <div className="composer__meta">
              <span>{caption.length}/500 characters</span>
              <button className="button button--primary" type="submit" disabled={!caption.trim() || isPending || !currentUid}>
                {isPending ? 'Publishing…' : 'Publish post'}
              </button>
            </div>
          </form>
          {composerError && <p className="alert alert--error" role="alert">{composerError}</p>}
          <p className="helper-text">The post appears immediately. If the API is unreachable, it is saved in this browser's IndexedDB outbox.</p>
        </section>

        <section className="feed-panel" id="feed" aria-labelledby="feed-title">
          <div className="section-heading section-heading--feed">
            <div>
              <p className="eyebrow">LIVE STREAM</p>
              <h2 id="feed-title">Community feed</h2>
            </div>
            <div className="feed-tools">
              <span className={`connection-pill${realtimeEnabled ? ' connection-pill--live' : ''}`}>
                <span className="status-dot" aria-hidden="true" />
                {realtimeEnabled ? 'Realtime enabled' : 'Realtime not configured'}
              </span>
              {queueCount > 0 && (
                <button className="button button--quiet button--small" type="button" onClick={() => void retrySync()}>
                  Sync {queueCount} pending
                </button>
              )}
            </div>
          </div>

          {notice && <p className="alert alert--info" role="status" aria-live="polite">{notice}</p>}
          {feedError && <p className="alert alert--warning" role="status">Could not refresh server posts: {feedError}</p>}

          {isLoading && optimisticPosts.length === 0 ? (
            <div className="skeleton-stack" aria-label="Loading posts" aria-busy="true">
              <div className="skeleton-card" />
              <div className="skeleton-card" />
            </div>
          ) : optimisticPosts.length === 0 ? (
            <div className="empty-state">
              <span className="empty-state__icon" aria-hidden="true">◎</span>
              <h3>No posts yet</h3>
              <p>Publish the first update to test the optimistic flow.</p>
            </div>
          ) : (
            <div className="post-list" aria-live="polite" aria-relevant="additions text">
              {optimisticPosts.map((post) => (
                <PostCard
                  key={post.clientRequestId}
                  post={post}
                  currentUid={currentUid}
                  onRetry={() => void retrySync(post.clientRequestId)}
                  onDiscard={() => void discard(post.clientRequestId)}
                />
              ))}
            </div>
          )}
          <p className="feed-footnote">Posts are reconciled by <code>clientRequestId</code>, not by array position.</p>
        </section>
      </section>

      <footer className="page-footer">
        <span>Bonus1_W6 · React 19 + Express 5 + Mongoose 9</span>
        <span>Local-first · Idempotent · Event-driven</span>
      </footer>
    </main>
  );
}
