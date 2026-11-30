// [LAB5][Ex 3.1] WebMCP feature detection (new document.modelContext / legacy navigator.modelContext) + tool registration with teardown
export function getModelContext() {
  if (typeof document !== 'undefined' && document.modelContext) return document.modelContext;
  if (typeof navigator !== 'undefined' && 'modelContext' in navigator) return navigator.modelContext;
  return null;
}

export function registerWebMcpTool(tool) {
  const mc = getModelContext();
  if (!mc?.registerTool) return () => {}; // unsupported browser: the app still works for humans
  const controller = new AbortController();
  try {
    const result = mc.registerTool(tool, { signal: controller.signal });
    result?.catch?.((err) => console.warn(`[webmcp] register ${tool.name} failed:`, err));
  } catch (err) {
    console.warn(`[webmcp] register ${tool.name} failed:`, err);
    return () => {};
  }
  return () => {
    controller.abort(); // current spec: unregister via AbortSignal
    try {
      mc.unregisterTool?.(tool.name); // legacy spec: unregisterTool(name)
    } catch {
      /* already removed via signal */
    }
  };
}