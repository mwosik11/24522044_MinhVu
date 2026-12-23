import { createServer as createHttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_ROOT } from '../src/config.js';
import { checkGuardrails } from '../src/tools/checkGuardrails.js';
import { assertAllowedUrl } from '../src/tools/net.js';
import { MUTATING_ENDPOINTS, probeApiAuth } from '../src/tools/probeApiAuth.js';
import { scanSecrets } from '../src/tools/scanSecrets.js';
import { Workspace } from '../src/workspace.js';
import { FAKE_AWS_KEY, FAKE_SECRET, fixtureRepo } from './helpers.js';

let workspace: Workspace;
beforeAll(async () => {
  workspace = await Workspace.open(await fixtureRepo());
});

describe('read-only workspace', () => {
  it('refuses absolute paths, .. escapes and symlinks leaving the root', async () => {
    await expect(workspace.resolve('/etc')).rejects.toThrow(/relative/);
    await expect(workspace.resolve('../..')).rejects.toThrow(/escapes/);
    await expect(workspace.resolve('escape')).rejects.toThrow(/escapes/);
    await expect(scanSecrets(workspace, '../')).rejects.toThrow(/escapes/);
  });
});

describe('scan_secrets', () => {
  it('finds committed keys, reports .env files without reading them, masks values, skips templates and node_modules', async () => {
    const { findings } = await scanSecrets(workspace);
    expect(findings.map((f) => `${f.rule}@${f.file}`).sort()).toEqual(['AWS_ACCESS_KEY@apps/api/src/config.ts', 'ENV_FILE_PRESENT@apps/api/.env']);
    expect(JSON.stringify(findings)).not.toContain(FAKE_AWS_KEY);
    expect(JSON.stringify(findings)).not.toContain(FAKE_SECRET);
  });
});

describe('check_guardrails', () => {
  it('flags every rubric integrity violation with file and line', async () => {
    const { findings } = await checkGuardrails(workspace);
    const hits = findings.map((f) => `${f.rule}@${f.file}:${f.line}`).sort();
    expect(hits).toEqual([
      'DEAD_HEROKU_URL@apps/api/src/config.ts:2',
      'DEPRECATED_GRIDFS@apps/api/package.json:1',
      'EXPLICIT_ANY@apps/web/src/App.tsx:1',
      'LEGACY_REACT_ROOT@apps/web/src/App.tsx:2',
      'RAM_MEDIA_UPLOAD@apps/api/package.json:1',
      'UNGUARDED_MUTATION@apps/api/src/routes/api.ts:2'
    ]);
  });
  it('the real S3T Pulse capstone passes every gate', async () => {
    const real = await Workspace.open(DEFAULT_ROOT);
    const { findings } = await checkGuardrails(real);
    expect(findings).toEqual([]);
    const secrets = await scanSecrets(real);
    expect(secrets.findings.filter((f) => f.rule !== 'ENV_FILE_PRESENT')).toEqual([]);
  });
});

describe('probe_api_auth', () => {
  let base: string;
  let server: ReturnType<typeof createHttpServer>;
  beforeAll(async () => {
    // One endpoint "forgets" its guard so the probe has something to catch.
    server = createHttpServer((req, res) => {
      res.statusCode = req.url === '/api/reels' && !req.headers.authorization ? 201 : 401;
      res.end('{}');
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it('reports each mutating endpoint and catches an unguarded one', async () => {
    const { results, allGuarded } = await probeApiAuth(base, ['127.0.0.1']);
    expect(results).toHaveLength(MUTATING_ENDPOINTS.length);
    expect(allGuarded).toBe(false);
    expect(results.find((r) => r.endpoint === '/api/reels')).toMatchObject({ anonymous: 201, forgedToken: 401, ok: false });
  });
  it('only talks to allow-listed hosts and refuses embedded credentials', () => {
    expect(() => assertAllowedUrl('https://example.com', ['127.0.0.1'])).toThrow(/AUDIT_ALLOWED_HOSTS/);
    expect(() => assertAllowedUrl('http://user:pw@127.0.0.1:4000', ['127.0.0.1'])).toThrow(/credentials/);
    expect(() => assertAllowedUrl('file:///etc/passwd', ['127.0.0.1'])).toThrow(/http/);
  });
});
