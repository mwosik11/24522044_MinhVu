import { AuthBar } from './components/AuthBar.jsx'
import { AuthBridge } from './components/AuthBridge.jsx'
import { AuthGate } from './components/AuthGate.jsx'

export default function App() {
  return (
    <>
      <AuthBridge />
      <header className="app-header">
        <h1>S3T Rooms</h1>
        <AuthBar />
      </header>
      <AuthGate>
        <main id="main" className="gate">
          <p>Signed in — the chat arrives in the next commits.</p>
        </main>
      </AuthGate>
    </>
  )
}