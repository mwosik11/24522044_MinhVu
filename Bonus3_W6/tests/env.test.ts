import { describe, expect, it } from 'vitest';
import { loadAgentConfig, loadServerConfig } from '../src/config/env.js';

const TOKEN = 'f'.repeat(64);

describe('configuration', () => {
  it('server: defaults bind loopback and derive the Host allow-list from PORT', () => {
    const config = loadServerConfig({ GITHUB_TOKEN: 'x', MCP_ACCESS_TOKEN: TOKEN, PORT: '4300' });
    expect(config.HOST).toBe('127.0.0.1');
    expect(config.allowedHosts).toEqual(['127.0.0.1:4300', 'localhost:4300', '[::1]:4300']);
    expect(config.ALLOWED_ORIGINS).toEqual(['http://127.0.0.1:4300', 'http://localhost:4300']);
  });

  it('server: refuses a short MCP token and a missing GitHub token, without printing values', () => {
    expect(() => loadServerConfig({ GITHUB_TOKEN: 'x', MCP_ACCESS_TOKEN: 'short' })).toThrow(/MCP_ACCESS_TOKEN must be at least 32/);
    expect(() => loadServerConfig({ MCP_ACCESS_TOKEN: TOKEN })).toThrow(/GITHUB_TOKEN/);
  });

  it('agent: Gemini key is optional and the client Origin defaults to the MCP URL origin', () => {
    const config = loadAgentConfig({ MCP_ACCESS_TOKEN: TOKEN, MCP_BASE_URL: 'http://127.0.0.1:4300/mcp' });
    expect(config.GEMINI_API_KEY).toBeUndefined();
    expect(config.clientOrigin).toBe('http://127.0.0.1:4300');
  });
});
