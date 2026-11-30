// [LAB5][Ex 3.1 + Ex 3.2] DEV ONLY — mocks document.modelContext to test tools when the browser lacks WebMCP.
// Enabled only via: http://localhost:5173/?mock-webmcp
export function installWebMcpMock() {
  if (document.modelContext || navigator.modelContext) return; // real implementation present → no mock

  const tools = new Map();
  const modelContext = {
    registerTool(tool, { signal } = {}) {
      if (tools.has(tool.name)) throw new Error(`Tool "${tool.name}" already registered`);
      tools.set(tool.name, tool);
      signal?.addEventListener('abort', () => tools.delete(tool.name));
    },
    unregisterTool(name) {
      tools.delete(name);
    },
  };
  Object.defineProperty(document, 'modelContext', { value: modelContext, configurable: true });

  // Fake agent: requestUserInteraction runs the callback that asks the user, as in the spec
  const client = { requestUserInteraction: (callback) => callback() };

  window.__webmcp = {
    list: () =>
      [...tools.values()].map((t) => ({ name: t.name, readOnly: t.annotations?.readOnlyHint ?? false })),
    call: async (name, input = {}) => {
      const tool = tools.get(name);
      if (!tool) throw new Error(`Tool "${name}" is not registered`);
      const result = await tool.execute(input, client);
      try {
        return JSON.parse(result);
      } catch {
        return result;
      }
    },
  };
  console.info('[webmcp-mock] installed — use __webmcp.list() and __webmcp.call(name, input)');
}