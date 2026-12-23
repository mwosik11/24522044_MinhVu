/**
 * DNS-rebinding defence in depth: a rebound hostname still reaches 127.0.0.1, but its Host
 * header carries the attacker's name. Only the configured host:port values are served.
 */
export function isAllowedHost(hostHeader: string | undefined, allowedHosts: readonly string[]): boolean {
  if (!hostHeader) return false;
  return allowedHosts.map((h) => h.toLowerCase()).includes(hostHeader.toLowerCase());
}
