import { useAppState } from '../context/useApp.js'

const LABEL = {
  initialized: 'Offline',
  connecting: 'Connecting…',
  connected: 'Live',
  unavailable: 'Reconnecting…',
  failed: 'Real-time unavailable',
  disconnected: 'Offline',
  unauthorized: 'Not authorized for live updates',
}

export function ConnectionBadge() {
  const { connection, auth } = useAppState()
  if (auth.status !== 'SIGNED_IN') return null

  return (
    <p className={`connection connection--${connection}`} role="status" aria-live="polite">
      <span className="connection__dot" aria-hidden="true" />
      {LABEL[connection] ?? connection}
    </p>
  )
}