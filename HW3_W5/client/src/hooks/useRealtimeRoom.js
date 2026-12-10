import { useEffect } from 'react'
import Pusher from 'pusher-js'
import { API_BASE } from '../api/chatApi.js'
import { channelForRoom, MESSAGE_EVENT } from '../constants.js'
import { useAppDispatch } from '../context/useApp.js'
import { getCachedIdToken } from '../lib/idTokenCache.js'

// Leak-free real-time subscription (Lab 5 contract):
// - deps are [roomId, dispatch] ONLY — never the messages array → the socket is NOT recreated per message
// - incoming events are dispatched as actions (APPEND via reducer), never setState on a captured array
// - cleanup unbinds handlers, unsubscribes the channel and disconnects the socket
export function useRealtimeRoom(roomId) {
  const dispatch = useAppDispatch()

  useEffect(() => {
    const pusher = new Pusher(import.meta.env.VITE_PUSHER_KEY, {
      cluster: import.meta.env.VITE_PUSHER_CLUSTER,
      // Private channel → pusher-js asks our API to sign the subscription (Firebase-guarded handshake)
      channelAuthorization: {
        endpoint: `${API_BASE}/api/pusher/auth`,
        transport: 'ajax',
        headersProvider: () => ({ Authorization: `Bearer ${getCachedIdToken() ?? ''}` }),
      },
    })

    pusher.connection.bind('state_change', ({ current }) => dispatch({ type: 'CONNECTION_CHANGED', state: current }))

    const channelName = channelForRoom(roomId)
    const channel = pusher.subscribe(channelName)
    channel.bind(MESSAGE_EVENT, (message) => dispatch({ type: 'MESSAGE_RECEIVED', message }))
    channel.bind('pusher:subscription_error', () => dispatch({ type: 'CONNECTION_CHANGED', state: 'unauthorized' }))

    // Mandatory teardown: prevents socket accumulation (room switch, sign-out, unmount, StrictMode)
    return () => {
      channel.unbind_all()
      pusher.unsubscribe(channelName)
      pusher.connection.unbind_all()
      pusher.disconnect()
    }
  }, [roomId, dispatch])
}