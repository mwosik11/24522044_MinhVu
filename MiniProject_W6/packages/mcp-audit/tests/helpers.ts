import { mkdir, mkdtemp, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** Built at runtime so the repository never contains a literal that looks like a real credential. */
export const FAKE_AWS_KEY = ['AKIA', 'ABCDEFGHIJKLMNOP'].join('');
export const FAKE_SECRET = ['abcdefghijklm', 'nopqrstuvwxyz123456'].join('');
/** A dead-host URL built at runtime (the capstone itself must never contain one). */
export const FAKE_DEAD_URL = ['https://old-app.', 'heroku', 'app.com/api'].join('');

/** A small fake capstone with one problem per rule. */
export async function fixtureRepo(): Promise<string> {
  const root = await mkdtemp(path.join(tmpdir(), 'mcp-audit-'));
  const write = async (file: string, content: string) => {
    await mkdir(path.dirname(path.join(root, file)), { recursive: true });
    await writeFile(path.join(root, file), content);
  };
  await write('apps/api/.env', `S3_SECRET_ACCESS_KEY=${FAKE_SECRET}\n`);
  await write('apps/api/.env.example', `S3_SECRET_ACCESS_KEY=${FAKE_SECRET}\n`);
  await write('apps/api/src/config.ts', `export const key = '${FAKE_AWS_KEY}';\nexport const legacy = '${FAKE_DEAD_URL}';\n`);
  await write('apps/api/package.json', '{ "dependencies": { "gridfs-stream": "^1.1.1", "multer": "^2.0.0" } }');
  await write('apps/api/src/routes/api.ts', "router.post('/posts', requireAuth, handler);\nrouter.post('/danger', async (req, res) => res.json({}));\n");
  await write('apps/web/src/App.tsx', 'const data: any = 1;\nReactDOM.render(<App />, root);\n');
  await write('node_modules/x/index.js', `const key = '${FAKE_AWS_KEY}';`);
  const outside = await mkdtemp(path.join(tmpdir(), 'mcp-outside-'));
  await writeFile(path.join(outside, 'secret.txt'), 'outside');
  await symlink(outside, path.join(root, 'escape'));
  return root;
}
