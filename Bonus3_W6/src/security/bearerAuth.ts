import { timingSafeEqual } from 'node:crypto';

/** Constant-time comparison for a bearer token; rejects absent, malformed and wrong-length values. */
export function hasValidBearerToken(authorizationHeader: string | undefined, expectedToken: string): boolean {
  if (!authorizationHeader?.startsWith('Bearer ')) return false;
  const supplied = Buffer.from(authorizationHeader.slice('Bearer '.length));
  const expected = Buffer.from(expectedToken);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
