import { useAuthListener } from '../hooks/useAuthListener.js'

// Renders nothing: owns the single Firebase auth listener. Uses dispatch only → never re-renders.
export function AuthBridge() {
  useAuthListener()
  return null
}