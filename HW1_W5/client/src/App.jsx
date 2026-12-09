import { useAppState } from './context/useApp.js'
import { useReelsFeed } from './hooks/useReelsFeed.js'
import { ThemeToggle } from './components/ThemeToggle.jsx'
import { FilterBar } from './components/FilterBar.jsx'
import { CaseTimeline } from './components/CaseTimeline.jsx'
import { ReelsFeed } from './components/ReelsFeed.jsx'

export default function App() {
  const { feed } = useAppState()
  useReelsFeed(feed.reloadToken)

  return (
    <>
      <a className="skip-link" href="#feed">
        Skip to clip feed
      </a>
      <main className="layout">
        <aside className="sidebar" aria-label="Control panel">
          <header className="sidebar__header">
            <hgroup>
              <h1>#JusticeForHimassTanVuu</h1>
              <p>Telemetry Reels · Handcam POV Archive</p>
            </hgroup>
            <ThemeToggle />
          </header>
          <FilterBar />
          <CaseTimeline />
        </aside>
        <ReelsFeed />
      </main>
    </>
  )
}