import { useState } from 'react'
import { AuthDialog, type AuthMode } from './components/AuthDialog'
import { useAuth } from './hooks/useAuth'
import { logout } from './lib/authService'

export default function App() {
  const auth = useAuth()
  const [dialogMode, setDialogMode] = useState<AuthMode | null>(null)

  return (
    <>
      <a href="#main" className="skip-link">Skip to main content</a>

      <header className="app-header">
        <h1>#JusticeForHimassTanVuu</h1>
        <nav aria-label="Account">
          {auth.status === 'loading' && <span aria-busy="true">Checking session…</span>}
          {auth.status === 'signed-out' && (
            <>
              <button type="button" onClick={() => setDialogMode('login')}>Sign in</button>
              <button type="button" onClick={() => setDialogMode('register')}>Register</button>
            </>
          )}
          {auth.status === 'signed-in' && (
            <>
              <span>Hello, {auth.user.displayName ?? auth.user.email}</span>
              <button type="button" onClick={() => void logout()}>Sign out</button>
            </>
          )}
        </nav>
      </header>

      <main id="main" className="app-main">
        <p>The evidence feed arrives in Exercise 0.2.</p>
      </main>

      {dialogMode && (
        <AuthDialog key={dialogMode} mode={dialogMode} onClose={() => setDialogMode(null)} />
      )}
    </>
  )
}