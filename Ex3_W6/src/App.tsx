import { AddMatchForm } from './components/AddMatchForm.tsx'
import { MatchTable } from './components/MatchTable.tsx'
import { StreakSummary } from './components/StreakSummary.tsx'
import { buildStreakReport } from './domain/streak.ts'
import { useMatches } from './features/matches/useMatches.ts'

export default function App() {
  const { state, addMatch } = useMatches()

  return (
    <main className="page">
      <header className="masthead">
        <h1>Man Dan FC — Streak Tracker</h1>
        <p className="tagline">Every result, every streak, validated end to end.</p>
      </header>

      {state.status === 'loading' && <p>Loading results…</p>}

      {state.status === 'error' && (
        <p className="error" role="alert">
          Could not load results. {state.message}
        </p>
      )}

      {state.status === 'ready' && (
        <>
          <StreakSummary report={buildStreakReport(state.matches)} />
          <AddMatchForm onAdd={addMatch} />
          <MatchTable matches={state.matches} />
        </>
      )}
    </main>
  )
}