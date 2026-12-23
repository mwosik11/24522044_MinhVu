import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';

const video = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', 'handcam-60fps.webm'));

/** The mock reel points at https://cdn.pulse.test: serve a real 60 fps WebM so the HUD can measure frames. */
export async function serveCdn(page: Page) {
  await page.route('https://cdn.pulse.test/**', (route) => route.fulfill({ status: 200, contentType: 'video/webm', body: video, headers: { 'Accept-Ranges': 'none' } }));
}

export const ROUTES = [
  { path: '/', heading: 'S3T Pulse — Verified Civic & Media Hub' },
  { path: '/tracker', heading: 'Man Dan FC crisis & streak tracker' },
  { path: '/reels', heading: 'Handcam POV reels' },
  { path: '/dossiers', heading: 'Verified civic dossiers' },
  { path: '/dossier/riverside-playground-safety', heading: 'Riverside playground safety review' }
] as const;
