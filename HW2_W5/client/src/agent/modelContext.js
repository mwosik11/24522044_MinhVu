// WebMCP compatibility layer.
// Current spec / Chrome 150+: document.modelContext, unregister via AbortSignal, registerTool() returns a Promise.
// Older early-preview builds (Chrome 146–151): navigator.modelContext and unregisterTool(name).

export function getModelContext() {
  if (typeof document !== 'undefined' && document.modelContext) return document.modelContext
  if (typeof navigator !== 'undefined' && 'modelContext' in navigator) return navigator.modelContext
  return null
}

export function isWebMcpSupported() {
  return getModelContext() !== null
}

// Registers every tool and ties their lifetime to `signal` (abort = unregister).
export async function registerTools(tools, signal) {
  const modelContext = getModelContext()
  if (!modelContext) return []

  const registered = []
  for (const tool of tools) {
    if (signal.aborted) break
    try {
      await modelContext.registerTool(tool, { signal })
      // The component may have unmounted while we awaited → undo immediately on legacy builds
      if (signal.aborted) {
        modelContext.unregisterTool?.(tool.name)
        break
      }
      registered.push(tool.name)
    } catch (err) {
      console.warn(`[webmcp] failed to register "${tool.name}":`, err)
    }
  }

  // Legacy builds ignore the signal option → unregister by name when the signal aborts.
  signal.addEventListener(
    'abort',
    () => {
      for (const name of registered) modelContext.unregisterTool?.(name)
    },
    { once: true },
  )

  return registered
}