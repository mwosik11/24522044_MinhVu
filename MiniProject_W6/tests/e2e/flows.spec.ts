import { expect, test } from '@playwright/test';
import { serveCdn } from './helpers';

test.beforeEach(async ({ page }) => serveCdn(page));

test('crisis tracker: streak, relegation zone and second-from-bottom are announced in text', async ({ page }) => {
  await page.goto('/tracker');
  await expect(page.getByText('consecutive defeats')).toBeVisible();
  await expect(page.getByText('9 of 10 (down 1 place)')).toBeVisible();
  const table = page.getByRole('table', { name: /bottom 3 are relegated/ });
  await expect(table.getByRole('row', { name: /Man Dan FC.*Second from bottom/ })).toHaveAttribute('aria-current', 'true');
  await expect(table.getByText('Relegation zone')).toHaveCount(3);
});

test('fan reaction: validation, then an optimistic post reconciled with the API', async ({ page }) => {
  await page.goto('/tracker');
  await expect(page.getByText('Sign in to post a matchday reaction.')).toBeVisible();
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  await page.getByRole('button', { name: 'Post reaction' }).click();
  await expect(page.getByRole('alert')).toHaveText('Write something first');
  await page.getByLabel('Your matchday reaction').fill('We go again on Saturday!');
  await page.getByRole('button', { name: 'Post reaction' }).click();
  const feed = page.getByRole('list', { name: 'Fan reactions, newest first' });
  await expect(feed.getByRole('listitem').first()).toContainText('We go again on Saturday!');
  await expect(feed.getByText('sending…')).toHaveCount(0);
  await expect(page.getByLabel('Your matchday reaction')).toHaveValue('');
});

test('dossier route: petition is signed once, evidence form validates then saves', async ({ page }) => {
  await page.goto('/dossiers');
  await page.getByRole('link', { name: 'Riverside playground safety review' }).click();
  await expect(page).toHaveURL(/\/dossier\/riverside-playground-safety$/);
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  await expect(page.getByText(/128\s+of 500 signatures/)).toBeVisible();
  await page.getByRole('button', { name: 'Sign petition' }).click();
  await expect(page.getByText(/129\s+of 500 signatures/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Signed' })).toBeDisabled();

  await page.getByLabel('Title').fill('No');
  await page.getByLabel('Source URL (https)').fill('javascript:alert(1)');
  await page.getByRole('button', { name: 'Add evidence' }).click();
  await expect(page.getByText('At least 3 characters')).toBeVisible();
  await expect(page.getByLabel('Title')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('Title').fill('Inspection note from 20 December');
  await page.getByLabel('Source URL (https)').fill('https://cdn.pulse.test/evidence/note.pdf');
  await page.getByRole('button', { name: 'Add evidence' }).click();
  await expect(page.getByText('Evidence added. A moderator will verify it.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Evidence (2)' })).toBeVisible();
});

test('unknown dossier and unknown page are handled without crashing', async ({ page }) => {
  await page.goto('/dossier/does-not-exist');
  await expect(page.getByRole('heading', { name: 'Dossier not found' })).toBeVisible();
  await page.goto('/dossier/..%2F..%2Fetc');
  await expect(page.getByRole('heading', { name: /not found/i })).toBeVisible();
  await page.goto('/no/such/page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('Handcam HUD measures real presented frames of a 60 fps reel', async ({ page }) => {
  await page.goto('/reels');
  const video = page.locator('video').first();
  await expect(video).toBeVisible();
  await video.evaluate((element: HTMLVideoElement) => element.play());
  const fps = page.getByRole('definition').filter({ hasText: '/ 60' }).first();
  await expect(fps).toHaveText(/^[1-9]\d* \/ 60$/, { timeout: 10_000 });
  await expect(page.getByText(/-?\d+(\.\d)?° \/ -?\d+(\.\d)?°/).first()).toBeVisible();
});
