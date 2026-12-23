import { describe, expect, it } from 'vitest';
import { isAllowedHost } from '../src/security/hostPolicy.js';

describe('Host allow-list (DNS-rebinding defence)', () => {
  const allowed = ['127.0.0.1:4300', 'localhost:4300'];
  it('accepts configured loopback names (case-insensitive)', () => {
    expect(isAllowedHost('127.0.0.1:4300', allowed)).toBe(true);
    expect(isAllowedHost('LOCALHOST:4300', allowed)).toBe(true);
  });
  it('rejects a rebound attacker hostname, another port and a missing Host', () => {
    expect(isAllowedHost('rebind.attacker.example:4300', allowed)).toBe(false);
    expect(isAllowedHost('127.0.0.1:9999', allowed)).toBe(false);
    expect(isAllowedHost(undefined, allowed)).toBe(false);
  });
});
