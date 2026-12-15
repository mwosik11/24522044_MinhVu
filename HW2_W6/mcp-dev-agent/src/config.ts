import { z } from 'zod';

const ConfigSchema = z.object({
  MCP_WORKSPACE_ROOT: z.string().min(1).default('.'),
  AUDIT_ALLOWED_HOSTS: z
    .string()
    .default('localhost,127.0.0.1,[::1]')
    .transform((v) =>
      v
        .split(',')
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean),
    ),
  CHROMIUM_EXECUTABLE_PATH: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined)),
});

export type ServerConfig = z.infer<typeof ConfigSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  return ConfigSchema.parse(env);
}