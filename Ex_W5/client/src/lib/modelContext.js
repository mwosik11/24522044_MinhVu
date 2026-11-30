// [LAB5][Ex 3.1] Feature-detect WebMCP (document.modelContext mới / navigator.modelContext cũ) + đăng ký tool có teardown
export function getModelContext() {
  if (typeof document !== 'undefined' && document.modelContext) return document.modelContext;
  if (typeof navigator !== 'undefined' && 'modelContext' in navigator) return navigator.modelContext;
  return null;
}

export function registerWebMcpTool(tool) {
  const mc = getModelContext();
  if (!mc?.registerTool) return () => {}; // trình duyệt không hỗ trợ: app vẫn chạy cho người dùng
  const controller = new AbortController();
  try {
    const result = mc.registerTool(tool, { signal: controller.signal });
    result?.catch?.((err) => console.warn(`[webmcp] register ${tool.name} failed:`, err));
  } catch (err) {
    console.warn(`[webmcp] register ${tool.name} failed:`, err);
    return () => {};
  }
  return () => {
    controller.abort(); // spec mới: gỡ tool bằng AbortSignal
    try {
      mc.unregisterTool?.(tool.name); // spec cũ: unregisterTool(name)
    } catch {
      /* đã được gỡ qua signal */
    }
  };
}