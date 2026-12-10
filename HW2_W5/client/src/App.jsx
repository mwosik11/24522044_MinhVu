import { DataLoader } from './components/DataLoader.jsx'
import { DraftList } from './components/DraftList.jsx'
import { ReadyGate } from './components/ReadyGate.jsx'
import { ReelInsights } from './components/ReelInsights.jsx'
import { ReelPicker } from './components/ReelPicker.jsx'

export default function App() {
  return (
    <>
      <a className="skip-link" href="#workspace">
        Skip to evidence workspace
      </a>
      <DataLoader />
      <header className="app-header">
        <h1>Evidence Copilot</h1>
        <p>Human interface first — the agent interface arrives in the next commits.</p>
      </header>
      <ReadyGate>
        <main className="layout">
          <ReelPicker />
          <section id="workspace" className="workspace" aria-label="Evidence workspace" tabIndex={-1}>
            <ReelInsights />
            <DraftList />
          </section>
        </main>
      </ReadyGate>
    </>
  )
}