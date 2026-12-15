/**
 * stderr-only logger.
 *
 * In an MCP stdio server, stdout is the JSON-RPC channel: a single stray
 * console.log corrupts the frame stream and the host drops the connection.
 * Every diagnostic therefore goes to stderr.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export interface Logger {
  debug(message: string, data?: unknown): void;
  info(message: string, data?: unknown): void;
  warn(message: string, data?: unknown): void;
  error(message: string, data?: unknown): void;
}

export function createLogger(
  scope: string,
  options: { level?: LogLevel; sink?: (line: string) => void } = {},
): Logger {
  const min = ORDER[options.level ?? (process.env.MCP_LOG_LEVEL as LogLevel | undefined) ?? 'info'] ?? ORDER.info;
  const sink = options.sink ?? ((line: string) => process.stderr.write(`${line}\n`));

  const emit = (level: LogLevel, message: string, data?: unknown) => {
    if (ORDER[level] < min) return;
    const suffix = data === undefined ? '' : ` ${JSON.stringify(data)}`;
    sink(`[${new Date().toISOString()}] ${level.toUpperCase()} ${scope}: ${message}${suffix}`);
  };

  return {
    debug: (m, d) => emit('debug', m, d),
    info: (m, d) => emit('info', m, d),
    warn: (m, d) => emit('warn', m, d),
    error: (m, d) => emit('error', m, d),
  };
}