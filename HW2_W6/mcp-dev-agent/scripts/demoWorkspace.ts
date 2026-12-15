import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Builds a small, deliberately broken project for demos and tests.
 *
 * The fake credentials are assembled from fragments at runtime so that this repository
 * itself never contains a contiguous secret-looking string (GitHub push protection and our
 * own scanner would rightly flag it). The generated folder is git-ignored.
 */
const j = (...parts: string[]) => parts.join('');

export const DEMO_SECRETS = {
  awsKeyId: j('AKIA', 'IOSFODNN7', 'EXAMPLE'),
  r2Secret: j('wJalrXUtnFEMI', '/K7MDENG/bPxRfiCY', 'EXAMPLEKEY'),
  mongoUri: j('mongodb+srv://', 'admin', ':', 'Hunter2Lab6pw', '@cluster0.example.net/hw2'),
  cloudinarySecret: j('Zx9Qe', 'Lm4Tr8Vb', 'N2wPk7Ys'),
  adminPassword: j('S3cret', '-Admin-', '2026!'),
  hardcodedToken: j('tok_', 'live_', '9f8e7d6c5b4a3210'),
} as const;

export const DEMO_FILES: Record<string, string> = {
  '.gitignore': 'node_modules/\ndist/\n',
  '.env': [
    '# Real credentials — and this file is NOT in .gitignore',
    `R2_ACCESS_KEY_ID=${DEMO_SECRETS.awsKeyId}`,
    `R2_SECRET_ACCESS_KEY=${DEMO_SECRETS.r2Secret}`,
    `MONGODB_URI=${DEMO_SECRETS.mongoUri}`,
    '',
  ].join('\n'),
  '.env.example': ['PORT=4000', 'MONGODB_URI=', `CLOUDINARY_API_SECRET=${DEMO_SECRETS.cloudinarySecret}`, ''].join('\n'),
  '.env.development': ['VITE_API_BASE_URL=http://localhost:4000', `VITE_ADMIN_PASSWORD=${DEMO_SECRETS.adminPassword}`, ''].join('\n'),
  'src/config.ts': [
    "export const API_BASE = 'https://lab6-evidence-api.herokuapp.com';",
    `export const uploadAuthToken = '${DEMO_SECRETS.hardcodedToken}';`,
    "export const cloudName = 'demo-cloud';",
    "export const apiKeyFromEnv = process.env.CLOUDINARY_API_KEY ?? '';",
    '',
  ].join('\n'),
  'src/EvidenceCard.tsx': `import { useState } from 'react';

interface Props {
  caption: string;
  mediaUrl: string;
  onShare: () => void;
}

export function EvidenceCard({ caption, mediaUrl, onShare }: Props) {
  const [verified, setVerified] = useState(false);
  return (
    <article className="card">
      <img src={mediaUrl} className="media" />
      <div className="verify" onClick={() => setVerified(!verified)}>
        {verified ? 'Verified' : 'Verify evidence'}
      </div>
      <button onClick={onShare}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16" /></svg>
      </button>
      <input placeholder="Add a note" />
      <span tabIndex={3}>{caption}</span>
    </article>
  );
}
`,
  'src/Clean.tsx': `export function Clean({ label }: { label: string }) {
  return (
    <button type="button" aria-label={label} onClick={() => undefined}>
      {label}
    </button>
  );
}
`,
  'public/index.html': `<!doctype html>
<html>
  <head><meta charset="utf-8" /></head>
  <body>
    <div class="topbar"><h2>Evidence feed</h2></div>
    <section>
      <h4>Latest clip</h4>
      <img src="clip.png" width="320" height="180" />
      <button><svg width="16" height="16" aria-hidden="true"></svg></button>
      <input type="text" />
      <span class="zoom">
        <a href="#zoom-in" style="display:inline-block;width:16px;height:16px">+</a><a href="#zoom-out" style="display:inline-block;width:16px;height:16px">-</a>
      </span>
      <div onclick="alert('liked')" style="cursor:pointer">Like</div>
    </section>
  </body>
</html>
`,
  'public/fixed.html': `<!doctype html>
<html lang="vi">
  <head><meta charset="utf-8" /><title>Evidence feed</title></head>
  <body>
    <header><h1>Evidence feed</h1></header>
    <main>
      <h2>Latest clip</h2>
      <img src="clip.png" alt="Handcam clip, round 3" width="320" height="180" />
      <label for="note">Note</label>
      <input id="note" type="text" />
      <button type="button" style="min-width:44px;min-height:44px">Like</button>
    </main>
  </body>
</html>
`,
};

export async function createDemoWorkspace(dir: string): Promise<string> {
  const root = path.resolve(dir);
  for (const [relative, content] of Object.entries(DEMO_FILES)) {
    const target = path.join(root, relative);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content, 'utf8');
  }
  return root;
}