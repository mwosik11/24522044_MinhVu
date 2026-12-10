import { AgentConsole } from './components/AgentConsole.jsx'
import { AppealForm } from './components/AppealForm.jsx'
import { ConsentDialog } from './components/ConsentDialog.jsx'
import { DataLoader } from './components/DataLoader.jsx'
import { DraftList } from './components/DraftList.jsx'
import { ReadyGate } from './components/ReadyGate.jsx'
import { ReelInsights } from './components/ReelInsights.jsx'
import { ReelPicker } from './components/ReelPicker.jsx'
import { WebMcpBridge } from './components/WebMcpBridge.jsx'

// App reads no state → it never re-renders; each panel subscribes to what it needs.
export default function App() {
  return (
    <>
      <a className="skip-link" href="#workspace">
        Skip to evidence workspace
      </a>
      <DataLoader />
      <WebMcpBridge />
      <header className="app-header">
        <h1>Evidence Copilot</h1>
        <p>One app, two interfaces: humans use the page, browser AI agents use WebMCP tools — every write needs your approval.</p>
      </header>
      <ReadyGate>
        <main className="layout">
          <ReelPicker />
          <section id="workspace" className="workspace" aria-label="Evidence workspace" tabIndex={-1}>
            <ReelInsights />
            <AppealForm />
            <DraftList />
          </section>
          <AgentConsole />
        </main>
      </ReadyGate>
      <ConsentDialog />
    </>
  )
}