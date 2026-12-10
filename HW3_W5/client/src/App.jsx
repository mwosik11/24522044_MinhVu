import { AuthBar } from './components/AuthBar.jsx'
import { AuthBridge } from './components/AuthBridge.jsx'
import { AuthGate } from './components/AuthGate.jsx'
import { RoomBridge } from './components/RoomBridge.jsx'

export default function App() {
  return (
    <>
      <AuthBridge />
      <header className="app-header">
        <h1>S3T Rooms</h1>
        <AuthBar />
      </header>
      <AuthGate>
        <>
          <RoomBridge />
          <main id="main" className="gate">
            <p>Signed in — check DevTools → Network → WS: exactly one Pusher socket.</p>
          </main>
        </>
      </AuthGate>
    </>
  )
}