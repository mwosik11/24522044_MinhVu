import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { DEMO_SECRETS } from '../scripts/demoWorkspace.js';
import { findHardcodedCredentials } from '../src/scanner/astSecrets.js';
import { isEnvFile, isEnvTemplate, parseEnv } from '../src/scanner/envFiles.js';
import { isPlaceholder, mask } from '../src/scanner/mask.js';
import { scanSecrets } from '../src/scanner/scanSecrets.js';
import { Workspace } from '../src/lib/workspace.js';
import { demoWorkspace } from './helpers.js';

describe('masking', () => {
  it('never reveals more than a short prefix', () => {
    const masked = mask('wJalrXUtnFEMIK7MDENGbPxRfiCYEXAMPLEKEY');
    expect(masked.startsWith('wJal')).toBe(true);
    expect(masked).not.toContain('EXAMPLEKEY');
  });
  it('recognises placeholders so templates are not flagged', () => {
    for (const v of ['', 'changeme', 'your-api-key', '<secret>', '${API_KEY}', 'xxx']) expect(isPlaceholder(v)).toBe(true);
    expect(isPlaceholder('Zx9QeLm4Tr8VbN2wPk7Ys')).toBe(false);
  });
});

describe('env helpers', () => {
  it('classifies env files and templates', () => {
    expect(isEnvFile('.env')).toBe(true);
    expect(isEnvFile('.env.local')).toBe(true);
    expect(isEnvFile('environment.ts')).toBe(false);
    expect(isEnvTemplate('.env.example')).toBe(true);
  });
  it('parses KEY=value lines with quotes, export and comments', () => {
    const entries = parseEnv('# c\nexport A="1"\nB=\'two\'\n\nC=3');
    expect(entries.map((e) => [e.key, e.value, e.line])).toEqual([
      ['A', '1', 2],
      ['B', 'two', 3],
      ['C', '3', 5],
    ]);
  });
});

describe('AST credential detection', () => {
  it('flags string literals assigned to secret-looking names', () => {
    const src = "const apiKey = 'Zx9QeLm4Tr8VbN2wPk7Ys';\nconst cfg = { clientSecret: 'Q1w2E3r4T5y6U7i8' };";
    const findings = findHardcodedCredentials('/x/a.ts', 'a.ts', src);
    expect(findings.map((f) => [f.rule, f.line])).toEqual([
      ['hardcoded-credential', 1],
      ['hardcoded-credential', 2],
    ]);
  });
  it('ignores env lookups, placeholders and non-secret names', () => {
    const src = "const apiKey = process.env.KEY ?? '';\nconst password = 'changeme';\nconst title = 'Zx9QeLm4Tr8VbN2wPk7Ys';";
    expect(findHardcodedCredentials('/x/a.ts', 'a.ts', src)).toEqual([]);
  });
});

describe('scanSecrets on the demo workspace', () => {
  it('reports every planted leak with file, line and severity', async () => {
    const { workspace } = await demoWorkspace();
    const report = await scanSecrets(workspace);
    const rules = report.findings.map((f) => `${f.rule}@${f.file}`);
    expect(rules).toEqual(
      expect.arrayContaining([
        'unignored-env-file@.env',
        'aws-access-key-id@.env',
        'mongodb-uri-with-password@.env',
        'secret-in-env-template@.env.example',
        'public-env-secret@.env.development',
        'hardcoded-credential@src/config.ts',
        'heroku-endpoint@src/config.ts',
      ]),
    );
    expect(report.summary).toMatchObject({ critical: 0, high: 7, low: 1 });
    expect(report.findings.every((f) => f.line >= 1)).toBe(true);
  });

  it('never echoes a full secret back to the model', async () => {
    const { workspace } = await demoWorkspace();
    const json = JSON.stringify(await scanSecrets(workspace));
    for (const secret of Object.values(DEMO_SECRETS)) expect(json).not.toContain(secret);
  });

  it('escalates a committed .env to critical', async () => {
    const { root } = await demoWorkspace();
    const git = (...args: string[]) => execFileSync('git', args, { cwd: root, stdio: 'ignore' });
    git('init', '-q');
    git('add', '-f', '.env');
    const report = await scanSecrets(await Workspace.open(root));
    expect(report.findings).toContainEqual(expect.objectContaining({ rule: 'committed-env-file', severity: 'critical', file: '.env' }));
  });

  it('can scan a sub-directory only', async () => {
    const { workspace } = await demoWorkspace();
    const report = await scanSecrets(workspace, 'src');
    expect(new Set(report.findings.map((f) => f.file))).toEqual(new Set(['src/config.ts']));
  });
});