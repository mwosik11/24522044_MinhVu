import { DataLoader } from './components/DataLoader.jsx'
import { ReadyGate } from './components/ReadyGate.jsx'

export default function App() {
  return (
    <>
      <DataLoader />
      <header className="app-header">
        <h1>Evidence Copilot</h1>
      </header>
      <ReadyGate>
        <main className="layout">
          <p>Data loaded — the panels arrive in the next commit.</p>
        </main>
      </ReadyGate>
    </>
  )
}