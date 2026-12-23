/**
 * WebMCP compatibility layer. Current spec (Chrome 150+): document.modelContext, registerTool() returns a
 * Promise and unregistration is tied to an AbortSignal. Early-preview builds: navigator.modelContext + unregisterTool(name).
 */
export interface WebMcpClient {
  signal?: AbortSignal;
  requestUserInteraction?: <T>(callback: () => Promise<T>) => Promise<T>;
}

export interface WebMcpTool {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: { readOnlyHint?: boolean; destructiveHint?: boolean };
  execute(input: unknown, client?: WebMcpClient): Promise<unknown>;
}

interface ModelContextLike {
  registerTool(tool: WebMcpTool, options?: { signal?: AbortSignal }): Promise<void> | void;
  unregisterTool?(name: string): void;
}

export function getModelContext(): ModelContextLike | null {
  const fromDocument = (document as Document & { modelContext?: ModelContextLike }).modelContext;
  if (fromDocument) return fromDocument;
  const fromNavigator = (navigator as Navigator & { modelContext?: ModelContextLike }).modelContext;
  return fromNavigator ?? null;
}

/** Registers every tool; aborting `signal` unregisters them (also on legacy builds). */
export async function registerTools(tools: WebMcpTool[], signal: AbortSignal): Promise<string[]> {
  const context = getModelContext();
  if (!context) return [];
  const registered: string[] = [];
  for (const tool of tools) {
    if (signal.aborted) break;
    try {
      await context.registerTool(tool, { signal });
      registered.push(tool.name);
    } catch (error) {
      console.warn(`[webmcp] could not register ${tool.name}:`, error);
    }
  }
  signal.addEventListener('abort', () => registered.forEach((name) => context.unregisterTool?.(name)), { once: true });
  return registered;
}
