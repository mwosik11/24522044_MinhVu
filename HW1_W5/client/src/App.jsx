import { useAppState } from './context/useApp.js'
import { useReelsFeed } from './hooks/useReelsFeed.js'
import { ReelsFeed } from './components/ReelsFeed.jsx'

export default function App() {
  const { feed } = useAppState()
  useReelsFeed(feed.reloadToken)

  return (
    <main className="layout">
      <ReelsFeed />
    </main>
  )
}