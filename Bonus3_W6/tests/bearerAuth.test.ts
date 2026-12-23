import { describe, expect, it } from 'vitest';
import { hasValidBearerToken } from '../src/security/bearerAuth.js';

const token = 'a'.repeat(64);

describe('MCP bearer authentication', () => {
  it('accepts the exact configured token', () => {
    expect(hasValidBearerToken(`Bearer ${token}`, token)).toBe(true);
  });
  it('rejects absent and non-Bearer authorization headers', () => {
    expect(hasValidBearerToken(undefined, token)).toBe(false);
    expect(hasValidBearerToken(token, token)).toBe(false);
  });
  it('rejects wrong-length and incorrect tokens without throwing', () => {
    expect(hasValidBearerToken('Bearer short', token)).toBe(false);
    expect(hasValidBearerToken(`Bearer ${'b'.repeat(64)}`, token)).toBe(false);
  });
});
