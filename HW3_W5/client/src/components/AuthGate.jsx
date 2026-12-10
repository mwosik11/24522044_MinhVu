import { useAppState } from '../context/useApp.js'

// Shows the chat only to signed-in users. Everything inside (Pusher socket, WebMCP tool) mounts on
// sign-in and is torn down on sign-out. `children` come from App (never re-renders) → React bails out
// of re-rendering them when this gate re-renders.
export function AuthGate({ children }) {
  const { auth } = useAppState()

  if (auth.status === 'SIGNED_IN') return children

  // LOADING and SIGNED_OUT share the same welcome panel → no layout shift when Firebase answers
  return (
    <main id="main" className="gate" aria-busy={auth.status === 'LOADING'}>
      <h2>Sign in to join the rooms</h2>
      <p>
        Two rooms are waiting: <strong>Community Appeal Hub</strong> (#JusticeForHimassTanVuu evidence verification)
        and <strong>Hen Ho Nhung Khong Yeu</strong>. Messages are tied to your Google account.
      </p>
    </main>
  )
}