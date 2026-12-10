import { ThemeToggle } from './components/ThemeToggle.jsx'
import { FilterBar } from './components/FilterBar.jsx'
import { CaseTimeline } from './components/CaseTimeline.jsx'
import { ReelsFeed } from './components/ReelsFeed.jsx'

// App does NOT subscribe to AppStateContext, so it never re-renders on state changes.
// Only the components that actually read state (FilterBar, ReelsFeed) re-render.
export default function App() {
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