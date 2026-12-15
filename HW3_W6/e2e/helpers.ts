import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { parseSeason, type Season } from '../src/domain/schema';

export const season = (): Season => parseSeason(JSON.parse(readFileSync(path.resolve('public/data/season.json'), 'utf8')));

/** Serve the season JSON from the test: first `initial`, then whatever `next()` returns. */
export async function serveSeasons(page: Page, initial: Season, next: () => Season | number = () => initial) {
  let calls = 0;
  await page.route('**/data/season.json', async (route) => {
    calls += 1;
    const body = calls === 1 ? initial : next();
    if (typeof body === 'number') return route.fulfill({ status: body, body: 'unavailable' });
    return route.fulfill({ json: body });
  });
  return { calls: () => calls };
}