import { describe, expect, it } from 'vitest';
import { addedLines, auditDiffs } from '../src/review/staticAudit.js';

describe('read-only deterministic diff audit', () => {
  it('maps added lines to new-file line numbers across hunks (context lines advance, removals do not)', () => {
    const patch = '@@ -1,3 +1,4 @@\n keep\n-old\n+new1\n+new2\n keep\n@@ -20,1 +21,2 @@\n ctx\n+late';
    expect(addedLines(patch)).toEqual([{ line: 2, text: 'new1' }, { line: 3, text: 'new2' }, { line: 22, text: 'late' }]);
  });

  it('flags unsafe HTML, private keys, retired GridFS and eval with file:line, worst first', () => {
    const findings = auditDiffs([{ filename: 'src/App.tsx', patch: '@@ -0,0 +1,4 @@\n+node.innerHTML = userInput;\n+gridfs-stream\n+-----BEGIN PRIVATE KEY-----\n+eval(code)' }]);
    expect(findings.map((f) => [f.rule, f.line])).toEqual([
      ['PRIVATE_KEY_LITERAL', 3], ['UNSAFE_HTML_SINK', 1], ['RETIRED_GRIDFS', 2], ['DYNAMIC_CODE_EXECUTION', 4],
    ]);
  });

  it('distinguishes a bundled client secret (high) from a server-side env reference (low)', () => {
    const findings = auditDiffs([{ filename: 'x.ts', patch: '@@ -0,0 +1,2 @@\n+const a = import.meta.env.VITE_SECRET_TOKEN;\n+const b = process.env.GITHUB_TOKEN;' }]);
    expect(findings.map((f) => [f.rule, f.severity])).toEqual([['CLIENT_BUNDLED_SECRET', 'high'], ['SECRET_ENV_REFERENCE', 'low']]);
  });

  it('detects hard-coded GitHub/Google keys, dead Heroku URLs, Firebase v8, ReactDOM.render and img without alt', () => {
    const patch = ['@@ -0,0 +1,6 @@', `+const t = "ghp_${'a'.repeat(36)}";`, `+const g = "AIza${'b'.repeat(35)}";`, '+fetch("https://old-app.herokuapp.com/api");', '+firebase.initializeApp(config);', '+ReactDOM.render(<App />, el);', '+return <img src="a.png">;'].join('\n');
    const rules = auditDiffs([{ filename: 'src/c.tsx', patch }]).map((f) => f.rule);
    expect(rules).toEqual(expect.arrayContaining(['HARDCODED_CREDENTIAL', 'DEAD_HEROKU_ENDPOINT', 'FIREBASE_V8_NAMESPACE', 'LEGACY_REACT_MOUNT', 'IMG_WITHOUT_ALT']));
    expect(rules.filter((r) => r === 'HARDCODED_CREDENTIAL')).toHaveLength(2);
  });

  it('ignores removed lines, file headers and files without a patch', () => {
    expect(auditDiffs([{ filename: 'old.ts', patch: '--- a/old.ts\n+++ b/old.ts\n@@ -1 +1 @@\n-node.innerHTML = x;\n+safe()' }, { filename: 'big.bin' }])).toEqual([]);
  });
});
