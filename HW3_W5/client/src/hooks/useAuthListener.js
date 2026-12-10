import { useEffect } from 'react'
import { onIdTokenChanged } from 'firebase/auth'
import { auth } from '../lib/firebase.js'
import { setCachedIdToken } from '../lib/idTokenCache.js'
import { useAppDispatch } from '../context/useApp.js'

// One Firebase listener for the whole app. onIdTokenChanged (not onAuthStateChanged) also fires on the
// hourly token refresh, so the cached token used by the Pusher handshake never goes stale.
export function useAuthListener() {
  const dispatch = useAppDispatch()

  useEffect(() => {
    const unsubscribe = onIdTokenChanged(auth, async (user) => {
      if (!user) {
        setCachedIdToken(null)
        dispatch({ type: 'AUTH_CHANGED', user: null })
        return
      }
      setCachedIdToken(await user.getIdToken())
      dispatch({
        type: 'AUTH_CHANGED',
        user: { uid: user.uid, displayName: user.displayName ?? user.email ?? 'Anonymous', photoURL: user.photoURL },
      })
    })
    return unsubscribe // teardown: no listener leak on unmount / StrictMode re-mount
  }, [dispatch])
}