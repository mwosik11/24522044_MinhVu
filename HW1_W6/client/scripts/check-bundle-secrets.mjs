// Fails the build check if anything that looks like a server secret ended up
// in the browser bundle (dist/). Run after `npm run build`.
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;

const FORBIDDEN = [
  { name: 'R2/S3 secret variable', pattern: /R2_SECRET_ACCESS_KEY|AWS_SECRET_ACCESS_KEY/ },
  { name: 'Cloudinary secret variable', pattern: /CLOUDINARY_API_SECRET/ },
  { name: 'Pusher secret variable', pattern: /PUSHER_SECRET/ },
  { name: 'MongoDB connection string', pattern: /mongodb(\+srv)?:\/\/[^\s"'`]+@/ },
  { name: 'Private key block', pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'Dead Heroku endpoint', pattern: /[a-z0-9-]+\.herokuapp\.com/ },
];

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (/\.(js|css|html|map)$/.test(entry.name)) yield path;
  }
}

let failures = 0;
let scanned = 0;
try {
  for await (const file of walk(DIST)) {
    scanned += 1;
    const text = await readFile(file, 'utf8');
    for (const { name, pattern } of FORBIDDEN) {
      if (pattern.test(text)) {
        failures += 1;
        console.error(`✗ ${name} found in ${file.replace(DIST, 'dist/')}`);
      }
    }
  }
} catch (err) {
  console.error('dist/ not found — run `npm run build` first.', err.message);
  process.exit(2);
}

if (failures > 0) process.exit(1);
console.warn(`✓ ${scanned} bundle files scanned, no server secrets found.`);