/**
 * MCP tool result helpers.
 *
 * - Success: human-readable `content` + machine-readable `structuredContent` that matches the
 *   tool's declared outputSchema.
 * - Expected failures (bad path, URL not allowed, page unreachable): `isError: true` with a text
 *   explanation. The host LLM sees the error and can self-correct; the server keeps running.
 */
export interface TextContent {
  type: 'text';
  text: string;
}

export interface ToolSuccess<T extends Record<string, unknown>> {
  [key: string]: unknown;
  content: TextContent[];
  structuredContent: T;
}

export interface ToolFailure {
  [key: string]: unknown;
  content: TextContent[];
  isError: true;
}

export function ok<T extends Record<string, unknown>>(summary: string, data: T): ToolSuccess<T> {
  return {
    content: [{ type: 'text', text: `${summary}\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

export function fail(message: string): ToolFailure {
  return { content: [{ type: 'text', text: message }], isError: true };
}

export function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}