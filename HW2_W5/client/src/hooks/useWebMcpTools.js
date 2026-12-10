import { useEffect } from 'react'
import { createEvidenceTools } from '../agent/tools.js'
import { getModelContext, registerTools } from '../agent/modelContext.js'
import { useAppDispatch } from '../context/useApp.js'

// Registers the 3 evidence tools for the lifetime of the calling component.
// Deps are [dispatch] only (stable) → tools are registered once, never re-registered on state changes.
export function useWebMcpTools() {
  const dispatch = useAppDispatch()

  useEffect(() => {
    // Fallback guard: no WebMCP in this browser ('modelContext' in document/navigator is false)
    const modelContext = getModelContext()
    if (!modelContext) {
      dispatch({ type: 'AGENT_STATUS_CHANGED', mode: 'UNSUPPORTED', tools: [] })
      return undefined
    }

    const controller = new AbortController()
    const tools = createEvidenceTools({
      onActivity: (activity) =>
        dispatch({
          type: 'AGENT_ACTIVITY_LOGGED',
          entry: { id: crypto.randomUUID(), at: new Date().toISOString(), ...activity },
        }),
      onReelFocused: (reelId) => dispatch({ type: 'REEL_SELECTED', reelId }),
      onDraftStaged: (draft) => dispatch({ type: 'DRAFT_STAGED', draft }),
    })

    registerTools(tools, controller.signal).then((names) => {
      if (controller.signal.aborted) return
      dispatch({ type: 'AGENT_STATUS_CHANGED', mode: modelContext.isShim ? 'SHIM' : 'NATIVE', tools: names })
    })

    // Unmount → abort → every tool is unregistered (no ghost tools left behind)
    return () => controller.abort()
  }, [dispatch])
}