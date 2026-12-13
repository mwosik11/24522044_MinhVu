import { useEffect, useState } from 'react'
import { onAuthStateChanged, type User } from 'firebase/auth'
import { auth } from '../lib/firebase'

export type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'signed-in'; user: User }

export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  useEffect(() => {
    // Subscribe EXACTLY ONCE on mount.
    // Legacy bug: useEffect(..., [user, username]) tore down and re-created
    // the auth listener on every keystroke in the username field (network storm).
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setState(user ? { status: 'signed-in', user } : { status: 'signed-out' })
    })
    return unsubscribe
  }, [])

  return state
}