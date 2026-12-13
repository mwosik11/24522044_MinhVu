import { useCallback, useEffect, useReducer, useState } from 'react'
import { AuthDialog, type AuthMode } from './components/AuthDialog'
import { Feed } from './components/Feed'
import { PostComposer } from './components/PostComposer'
import { feedReducer, initialFeedState } from './features/feed/feedReducer'
import { useAuth } from './hooks/useAuth'
import { usePusherDelta } from './hooks/usePusherDelta'
import { fetchPosts } from './lib/api'
import { logout } from './lib/authService'
import type { Post } from './schemas/post'

export default function App() {
  const auth = useAuth()
  const [feed, dispatch] = useReducer(feedReducer, initialFeedState)
  const [retryTick, setRetryTick] = useState(0)
  const [dialogMode, setDialogMode] = useState<AuthMode | null>(null)

  // Initial feed load (once, or when the user presses "Retry")
  useEffect(() => {
    const controller = new AbortController()
    dispatch({ type: 'FETCH_START' })
    fetchPosts(controller.signal)
      .then((posts) => dispatch({ type: 'FETCH_SUCCESS', posts }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        dispatch({ type: 'FETCH_ERROR', error: err instanceof Error ? err.message : 'Unknown error' })
      })
    return () => controller.abort()
  }, [retryTick])

  // Afterwards only realtime deltas are merged — no full refetch
  usePusherDelta('posts', dispatch)

  const handleCreated = useCallback((post: Post) => {
    dispatch({ type: 'POST_UPSERTED', post })
  }, [])

  return (
    <>
      <a href="#main" className="skip-link">Skip to main content</a>

      <header className="app-header">
        <h1>#JusticeForHimassTanVuu</h1>
        <nav aria-label="Account">
          {auth.status === 'loading' && <span aria-busy="true">Checking session…</span>}
          {auth.status === 'signed-out' && (
            <>
              <button type="button" onClick={() => setDialogMode('login')}>Sign in</button>
              <button type="button" onClick={() => setDialogMode('register')}>Register</button>
            </>
          )}
          {auth.status === 'signed-in' && (
            <>
              <span>Hello, {auth.user.displayName ?? auth.user.email}</span>
              <button type="button" onClick={() => void logout()}>Sign out</button>
            </>
          )}
        </nav>
      </header>

      <main id="main" className="app-main">
        {auth.status === 'signed-in' && <PostComposer user={auth.user} onCreated={handleCreated} />}
        <Feed state={feed} onRetry={() => setRetryTick((t) => t + 1)} />
      </main>

      {dialogMode && (
        <AuthDialog key={dialogMode} mode={dialogMode} onClose={() => setDialogMode(null)} />
      )}
    </>
  )
}