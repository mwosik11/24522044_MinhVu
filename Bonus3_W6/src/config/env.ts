import { z } from 'zod';

/** The only MCP protocol revision this endpoint serves (stateless, per-request envelope). */
export const MCP_PROTOCOL_VERSION = '2026-07-28';

const csv = z.string().transform((value) => value.split(',').map((entry) => entry.trim()).filter(Boolean));

const ServerEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4300),
  /** Exact browser/agent origins allowed to call /mcp. A request without one of these is refused (403). */
  ALLOWED_ORIGINS: csv.pipe(z.array(z.string()).min(1)).default(['http://127.0.0.1:4300', 'http://localhost:4300']),
  /** Host header allow-list (DNS-rebinding defence). Defaults to the loopback names for PORT. */
  ALLOWED_HOSTS: csv.optional(),
  GITHUB_TOKEN: z.string().min(1, 'GITHUB_TOKEN is required (read-only PR scopes)'),
  GITHUB_API_URL: z.url().default('https://api.github.com'),
  MCP_ACCESS_TOKEN: z.string().min(32, 'MCP_ACCESS_TOKEN must be at least 32 characters (openssl rand -hex 32)'),
  PREVIEW_AUDIT_PATH: z.string().default('artifacts/preview-audit.json'),
});

const AgentEnvSchema = z.object({
  MCP_BASE_URL: z.url().default('http://127.0.0.1:4300/mcp'),
  /** Origin the trusted agent presents; must be listed in the server's ALLOWED_ORIGINS. */
  MCP_CLIENT_ORIGIN: z.string().optional(),
  MCP_ACCESS_TOKEN: z.string().min(32, 'MCP_ACCESS_TOKEN must be at least 32 characters'),
  /** Optional: without a key the CLI still publishes the deterministic tables (no model narrative). */
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().default('gemini-3.8-flash'),
});

export type ServerConfig = z.infer<typeof ServerEnvSchema> & { allowedHosts: string[] };
export type AgentConfig = z.infer<typeof AgentEnvSchema> & { clientOrigin: string };

function describe(error: z.ZodError): string {
  return error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
}

export function loadServerConfig(source: NodeJS.ProcessEnv = process.env): ServerConfig {
  const parsed = ServerEnvSchema.safeParse(source);
  if (!parsed.success) throw new Error(`Invalid server environment: ${describe(parsed.error)}`);
  const config = parsed.data;
  const allowedHosts = config.ALLOWED_HOSTS?.length
    ? config.ALLOWED_HOSTS
    : [`127.0.0.1:${config.PORT}`, `localhost:${config.PORT}`, `[::1]:${config.PORT}`];
  return { ...config, allowedHosts };
}

export function loadAgentConfig(source: NodeJS.ProcessEnv = process.env): AgentConfig {
  const parsed = AgentEnvSchema.safeParse(source);
  if (!parsed.success) throw new Error(`Invalid agent environment: ${describe(parsed.error)}`);
  const config = parsed.data;
  return { ...config, clientOrigin: config.MCP_CLIENT_ORIGIN || new URL(config.MCP_BASE_URL).origin };
}
