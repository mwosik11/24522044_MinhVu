import AxeBuilder from '@axe-core/playwright';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const API = 'http://127.0.0.1:4100/api/v2/posts';

type ServerPost = { _id: string; clientRequestId: string; caption: string };

async function serverPostsWith(request: APIRequestContext, caption: string): Promise<ServerPost[]> {
  const res = await request.get(API);
  return ((await res.json()) as ServerPost[]).filter((p) => p.caption === caption);
}

async function publish(page: Page, caption: string) {
  await page.getByLabel("What's happening?").fill(caption);
  await page.getByRole('button', { name: 'Publish post' }).click();
}

const unique = (label: string) => `${label} ${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Create a post' })).toBeVisible();
});

test('optimistic card appears at once, then becomes Synchronized — one card, one row', async ({ page, request }) => {
  const caption = unique('Optimistic');
  // Slow the API down so the optimistic state is observable.
  await page.route('**/api/v2/posts', async (route) => {
    if (route.request().method() === 'POST') await new Promise((r) => setTimeout(r, 600));
    await route.continue();
  });
  await publish(page, caption);

  const card = page.getByRole('article').filter({ hasText: caption });
  await expect(card).toContainText('Pending Sync');
  await expect(card).toContainText('Synchronized');
  await expect(page.getByRole('article').filter({ hasText: caption })).toHaveCount(1);
  expect(await serverPostsWith(request, caption)).toHaveLength(1);
});

test('double-submit burst (dblclick + Enter spam) stores exactly one post', async ({ page, request }) => {
  const caption = unique('Burst');
  await page.route('**/api/v2/posts', async (route) => {
    if (route.request().method() === 'POST') await new Promise((r) => setTimeout(r, 400));
    await route.continue();
  });
  await page.getByLabel("What's happening?").fill(caption);
  const button = page.getByRole('button', { name: 'Publish post' });
  await button.dblclick();
  await page.keyboard.press('Enter');

  await expect(page.getByRole('article').filter({ hasText: caption })).toContainText('Synchronized');
  expect(await serverPostsWith(request, caption)).toHaveLength(1);
});

test('ghost write: server commits but the response is lost → outbox retries with the same id → 200 replay, no duplicate', async ({ page, request }) => {
  const caption = unique('Ghost');
  let firstPost = true;
  const seenIds: string[] = [];
  await page.route('**/api/v2/posts', async (route) => {
    const req = route.request();
    if (req.method() !== 'POST') return route.continue();
    seenIds.push((req.postDataJSON() as { clientRequestId: string }).clientRequestId);
    if (firstPost) {
      firstPost = false;
      await route.fetch(); // the server really stores the post…
      return route.abort('connectionreset'); // …but the browser never receives the answer
    }
    return route.continue();
  });

  await publish(page, caption);

  await expect(page.getByRole('article').filter({ hasText: caption })).toContainText('Synchronized');
  expect(seenIds).toHaveLength(2);
  expect(seenIds[1]).toBe(seenIds[0]); // same clientRequestId on the retry
  expect(await serverPostsWith(request, caption)).toHaveLength(1);
  await expect(page.getByRole('status').filter({ hasText: /synchronized|recognized/i }).first()).toBeVisible();
});

test('offline: post waits as Pending Sync in IndexedDB and is flushed by the window "online" event', async ({ page, context, request }) => {
  const caption = unique('Offline');
  await context.setOffline(true);
  await publish(page, caption);

  const card = page.getByRole('article').filter({ hasText: caption });
  await expect(card).toContainText('Pending Sync');
  await expect(page.getByRole('button', { name: /Sync 1 pending/ })).toBeVisible();
  const queued = await page.evaluate(() => new Promise<number>((resolve) => {
    const open = indexedDB.open('bonus1-w6-offline');
    open.onsuccess = () => {
      const all = open.result.transaction('post-outbox').objectStore('post-outbox').getAll();
      all.onsuccess = () => resolve(all.result.length);
    };
  }));
  expect(queued).toBe(1);
  expect(await serverPostsWith(request, caption)).toHaveLength(0);

  await context.setOffline(false);
  await expect(card).toContainText('Synchronized');
  expect(await serverPostsWith(request, caption)).toHaveLength(1);
  await expect(page.getByRole('button', { name: /Sync \d+ pending/ })).toHaveCount(0);
});

test('Express 5 contract over HTTP: 201 → cached 200 replay → 409 on a changed payload', async ({ request }) => {
  const body = { clientRequestId: crypto.randomUUID(), caption: unique('HTTP'), mediaUrl: null };
  const first = await request.post(API, { data: body, headers: { 'X-Demo-User': 'e2e' } });
  const replay = await request.post(API, { data: body, headers: { 'X-Demo-User': 'e2e' } });
  const changed = await request.post(API, { data: { ...body, caption: 'changed' }, headers: { 'X-Demo-User': 'e2e' } });

  expect(first.status()).toBe(201);
  expect(replay.status()).toBe(200);
  expect(replay.headers()['idempotency-replayed']).toBe('true');
  expect((await replay.json()).post._id).toBe((await first.json()).post._id);
  expect(changed.status()).toBe(409);
});

test('no WCAG 2.2 AA violations with a synced and a pending card', async ({ page, context }) => {
  await publish(page, unique('A11y synced'));
  await expect(page.getByText('Synchronized').first()).toBeVisible();
  await context.setOffline(true);
  await publish(page, unique('A11y pending'));
  await expect(page.getByText('Pending Sync').first()).toBeVisible();

  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
  await context.setOffline(false);
});
