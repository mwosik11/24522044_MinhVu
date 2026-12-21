// Bundle budget: fails the build pipeline if the shipped JS grows past the budget.
// Guards against regressions such as React's development build leaking into `vite build`.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_GZIP_KB = 110;
const dir = 'dist/assets';
const js = readdirSync(dir).filter((f) => f.endsWith('.js'));
if (js.length === 0) {
  console.error('No JS in dist/assets — run `npm run build` first.');
  process.exit(1);
}
let total = 0;
for (const f of js) {
  const kb = gzipSync(readFileSync(join(dir, f))).length / 1024;
  total += kb;
  console.info(`${f}: ${kb.toFixed(1)} kB gzip`);
}
console.info(`total ${total.toFixed(1)} kB gzip (budget ${BUDGET_GZIP_KB} kB)`);
if (total > BUDGET_GZIP_KB) {
  console.error('Bundle budget exceeded.');
  process.exit(1);
}