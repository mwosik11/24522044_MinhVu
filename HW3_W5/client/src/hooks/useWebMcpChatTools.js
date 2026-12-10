import { useEffect } from 'react'
import { createChatTools } from '../agent/chatTools.js'
import { getModelContext, registerTools } from '../agent/modelContext.js'
import { useAppDispatch } from '../context/useApp.js'

// Registered only while the user is signed in (the calling component lives inside <AuthGate>),
// and unregistered on sign-out / unmount by aborting the signal → zero ghost tools.
export function useWebMcpChatTools() {
  const dispatch = useAppDispatch()

  useEffect(() => {
    const modelContext = getModelContext()
    if (!modelContext) {
      dispatch({ type: 'AGENT_STATUS_CHANGED', mode: 'UNSUPPORTED', tools: [] })
      return undefined
    }

    const controller = new AbortController()
    const tools = createChatTools({
      onMessagePosted: (message) => dispatch({ type: 'MESSAGE_RECEIVED', message }),
    })

    registerTools(tools, controller.signal).then((names) => {
      if (controller.signal.aborted) return
      dispatch({ type: 'AGENT_STATUS_CHANGED', mode: modelContext.isShim ? 'SHIM' : 'NATIVE', tools: names })
    })

    return () => controller.abort()
  }, [dispatch])
}