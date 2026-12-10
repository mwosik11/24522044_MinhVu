import { useAppState } from '../context/useApp.js'

// Shows the workspace only once the reels list AND the first reel's insights are loaded,
// so the page appears in one piece instead of panels pushing each other down (CLS ≈ 0).
// `children` are elements created by App (which never re-renders), so re-rendering this gate
// does NOT re-render them — React bails out on identical element references.
export function ReadyGate({ children }) {
  const { reels, insights } = useAppState()
  const ready =
    reels.status === 'ERROR' ||
    (reels.status === 'SUCCESS' && (reels.items.length === 0 || insights.reelId !== null))

  if (!ready) {
    return (
      <main className="layout layout--loading">
        <p aria-busy="true">Loading evidence…</p>
      </main>
    )
  }
  return children
}