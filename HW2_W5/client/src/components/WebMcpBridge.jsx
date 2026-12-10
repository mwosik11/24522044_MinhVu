import { useWebMcpTools } from '../hooks/useWebMcpTools.js'

// Renders nothing: owns the WebMCP tool lifecycle (register on mount, unregister on unmount).
// It only uses dispatch, so it never re-renders when state changes.
export function WebMcpBridge() {
  useWebMcpTools()
  return null
}