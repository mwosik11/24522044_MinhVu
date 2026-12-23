import { assertAllowedUrl } from './net.js';

/** Every mutating endpoint of apps/api. Each must answer 401 to an anonymous and to a forged token. */
export const MUTATING_ENDPOINTS = [
  '/api/posts',
  '/api/reels',
  '/api/tracker/matches',
  '/api/dossiers/riverside-playground-safety/evidence',
  '/api/petitions/riverside-playground-repair/sign',
  '/api/media/sign'
] as const;

export interface ProbeResult { endpoint: string; anonymous: number; forgedToken: number; ok: boolean }

/** Sends only unauthenticated requests with an empty body: it cannot change any data. */
export async function probeApiAuth(baseUrl: string, allowedHosts: readonly string[], fetchImpl: typeof fetch = fetch): Promise<{ results: ProbeResult[]; allGuarded: boolean }> {
  const base = assertAllowedUrl(baseUrl, allowedHosts);
  const results: ProbeResult[] = [];
  for (const endpoint of MUTATING_ENDPOINTS) {
    const target = new URL(endpoint, base);
    const send = (headers: Record<string, string>) =>
      fetchImpl(target, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: '{}', redirect: 'manual', signal: AbortSignal.timeout(10_000) }).then((r) => r.status);
    const anonymous = await send({});
    const forgedToken = await send({ Authorization: 'Bearer forged.audit.token' });
    results.push({ endpoint, anonymous, forgedToken, ok: anonymous === 401 && forgedToken === 401 });
  }
  return { results, allGuarded: results.every((r) => r.ok) };
}
