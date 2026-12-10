// DEV-ONLY stand-in for document.modelContext, so the tools can be exercised in any browser
// (Safari, Chrome without the WebMCP flag). Enabled only with `npm run dev` + `?webmcp=shim` in the URL.
// It is never installed when the browser provides a native implementation.

class ModelContextShim extends EventTarget {
  #tools = new Map()
  isShim = true

  async registerTool(tool, { signal } = {}) {
    if (!tool?.name || !tool?.description) throw new TypeError('Tool needs a name and a description')
    if (this.#tools.has(tool.name)) throw new Error(`Tool "${tool.name}" is already registered`)
    if (signal?.aborted) return
    this.#tools.set(tool.name, tool)
    this.dispatchEvent(new Event('toolchange'))
    signal?.addEventListener(
      'abort',
      () => {
        this.#tools.delete(tool.name)
        this.dispatchEvent(new Event('toolchange'))
      },
      { once: true },
    )
  }

  async getTools() {
    return [...this.#tools.values()].map(({ name, description, inputSchema, annotations }) => ({
      name,
      description,
      inputSchema,
      annotations,
    }))
  }

  // Mirrors what an agent does: look up the tool and call execute(input, { signal }).
  async executeTool(name, input) {
    const tool = this.#tools.get(name)
    if (!tool) throw new Error(`Unknown tool "${name}"`)
    return tool.execute(input, { signal: new AbortController().signal })
  }
}

export function installDevShimIfRequested() {
  if (!import.meta.env.DEV) return false
  if (!new URLSearchParams(window.location.search).has('webmcp')) return false
  if (document.modelContext || 'modelContext' in navigator) return false // native wins
  Object.defineProperty(document, 'modelContext', { value: new ModelContextShim(), configurable: true })
  console.info('[webmcp] dev shim installed on document.modelContext')
  return true
}