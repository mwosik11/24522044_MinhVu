import { AuthBar } from './components/AuthBar.jsx'
import { AuthBridge } from './components/AuthBridge.jsx'
import { AuthGate } from './components/AuthGate.jsx'
import { ChatWorkspace } from './components/ChatWorkspace.jsx'
import { ConnectionBadge } from './components/ConnectionBadge.jsx'
import { ConsentDialog } from './components/ConsentDialog.jsx'

// App reads no state → it never re-renders; each component subscribes to what it needs.
export default function App() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to chat
      </a>
      <AuthBridge />
      <header className="app-header">
        <h1>S3T Rooms</h1>
        <ConnectionBadge />
        <AuthBar />
      </header>
      <AuthGate>
        <ChatWorkspace />
      </AuthGate>
      <ConsentDialog />
    </>
  )
}