export type OriginDecision = { allowed: true } | { allowed: false; reason: string };

/**
 * Guardrail 02 (slide 38): a request must carry an Origin that exactly matches a pre-approved
 * entry. A MISSING Origin is refused too — otherwise a DNS-rebinding page or any non-browser
 * attacker could simply omit the header. Comparison is on the serialized origin only.
 */
export function validateOrigin(originHeader: string | undefined, allowedOrigins: readonly string[]): OriginDecision {
  if (!originHeader) return { allowed: false, reason: 'Origin header is required' };
  let parsed: URL;
  try {
    parsed = new URL(originHeader);
  } catch {
    return { allowed: false, reason: 'Malformed Origin header' };
  }
  if (parsed.origin !== originHeader) {
    return { allowed: false, reason: 'Origin must be a serialized origin without path, query or trailing slash' };
  }
  return allowedOrigins.includes(parsed.origin)
    ? { allowed: true }
    : { allowed: false, reason: 'Origin is not in the configured allow-list' };
}
