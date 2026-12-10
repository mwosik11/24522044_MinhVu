import { signInWithPopup, signOut } from 'firebase/auth'
import { auth, googleProvider } from '../lib/firebase.js'
import { useAppDispatch, useAppState } from '../context/useApp.js'

const POPUP_DISMISSED = new Set(['auth/popup-closed-by-user', 'auth/cancelled-popup-request'])

export function AuthBar() {
  const { auth: authState } = useAppState()
  const dispatch = useAppDispatch()

  const handleSignIn = async () => {
    try {
      await signInWithPopup(auth, googleProvider) // onIdTokenChanged updates the state
    } catch (err) {
      if (!POPUP_DISMISSED.has(err.code)) dispatch({ type: 'AUTH_FAILED', error: err.message })
    }
  }

  // Same footprint as the real button → the header never changes size (no layout shift)
  if (authState.status === 'LOADING') {
    return (
      <p className="auth-bar">
        <button type="button" className="btn btn--ghost auth-bar__btn" disabled aria-busy="true">
          Checking…
        </button>
      </p>
    )
  }

  if (authState.status === 'SIGNED_OUT') {
    return (
      <p className="auth-bar">
        <button type="button" className="btn btn--primary auth-bar__btn" onClick={handleSignIn}>
          Sign in with Google
        </button>
        {authState.error && <span role="alert">{authState.error}</span>}
      </p>
    )
  }

  const { displayName, photoURL } = authState.user
  return (
    <p className="auth-bar">
      {photoURL && <img src={photoURL} alt="" width="32" height="32" className="avatar" referrerPolicy="no-referrer" />}
      <span className="auth-bar__name">{displayName}</span>
      <button type="button" className="btn btn--ghost" onClick={() => signOut(auth)}>
        Sign out
      </button>
    </p>
  )
}