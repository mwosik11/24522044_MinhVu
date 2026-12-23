import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Default audit root: the capstone folder (two levels above this package). */
export const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

export function auditConfig(env: NodeJS.ProcessEnv = process.env) {
  return {
    root: env['MCP_AUDIT_ROOT'] || DEFAULT_ROOT,
    allowedHosts: (env['AUDIT_ALLOWED_HOSTS'] || '127.0.0.1,localhost').split(',').map((host) => host.trim()).filter(Boolean),
    chromiumExecutablePath: env['CHROMIUM_EXECUTABLE_PATH'] || undefined
  };
}
