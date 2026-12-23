import { describe, expect, it } from 'vitest';
import { validateOrigin } from '../src/security/originPolicy.js';

describe('Origin allow-list (Guardrail 02)', () => {
  const allowed = ['http://127.0.0.1:4300', 'https://review.example.com'];
  it('rejects a MISSING Origin — requests lacking a pre-approved Origin are discarded', () => {
    expect(validateOrigin(undefined, allowed)).toEqual({ allowed: false, reason: 'Origin header is required' });
  });
  it('allows an exact configured origin', () => expect(validateOrigin('https://review.example.com', allowed).allowed).toBe(true));
  it('rejects an unknown origin', () => expect(validateOrigin('https://attacker.example', allowed).allowed).toBe(false));
  it('rejects look-alikes: other port, other scheme, subdomain', () => {
    expect(validateOrigin('http://127.0.0.1:4301', allowed).allowed).toBe(false);
    expect(validateOrigin('http://review.example.com', allowed).allowed).toBe(false);
    expect(validateOrigin('https://evil.review.example.com', allowed).allowed).toBe(false);
  });
  it('rejects paths, trailing slashes, "null" and malformed values', () => {
    expect(validateOrigin('https://review.example.com/path', allowed).allowed).toBe(false);
    expect(validateOrigin('https://review.example.com/', allowed).allowed).toBe(false);
    expect(validateOrigin('null', allowed).allowed).toBe(false);
    expect(validateOrigin('not-a-url', allowed).allowed).toBe(false);
  });
});
