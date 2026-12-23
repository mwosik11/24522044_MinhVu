/** Network tools only talk to allow-listed hosts (no SSRF into the developer's network or the internet). */
export function assertAllowedUrl(value: string, allowedHosts: readonly string[]): URL {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`Not a URL: ${value}`);
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('Only http(s) URLs can be audited');
  if (url.username || url.password) throw new Error('URLs with credentials are refused');
  if (!allowedHosts.includes(url.hostname)) throw new Error(`Host ${url.hostname} is not in AUDIT_ALLOWED_HOSTS (${allowedHosts.join(', ')})`);
  return url;
}
