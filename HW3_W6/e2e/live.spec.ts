import { expect, test } from '@playwright/test';
import { applyDemoStep } from '../src/feed/demoReplayFeed';
import { season, serveSeasons } from './helpers';

test.describe('real-time updates', () => {
  test('polling picks up a live defeat, then the final whistle extends the streak', async ({ page }) => {
    await page.clock.install();
    const base = season();
    const steps = [
      applyDemoStep(base, { minute: 64, homeGoals: 0, awayGoals: 2, status: 'live' }),
      applyDemoStep(base, { minute: 90, homeGoals: 0, awayGoals: 2, status: 'finished' }),
    ];
    let i = 0;
    await serveSeasons(page, base, () => steps[Math.min(i++, steps.length - 1)] ?? base);

    await page.goto('/');
    await expect(page.getByTestId('streak-count')).toHaveText('5 trận');
    await expect(page.getByTestId('provisional')).toHaveCount(0);

    await page.clock.runFor(30_000);
    await expect(page.getByTestId('provisional')).toContainText('phút 64');
    await expect(page.getByTestId('announcer')).toContainText('có thể lên 6 trận');

    await page.clock.runFor(30_000);
    await expect(page.getByTestId('streak-count')).toHaveText('6 trận');
    await expect(page.getByTestId('announcer')).toContainText('hiện là 6 trận');
  });

  test('a failing refresh keeps the last table on screen and says so', async ({ page }) => {
    await page.clock.install();
    await serveSeasons(page, season(), () => 503);
    await page.goto('/');
    await expect(page.getByTestId('streak-count')).toHaveText('5 trận');
    await page.clock.runFor(30_000);
    await expect(page.getByTestId('live-status')).toContainText('đang hiển thị dữ liệu cũ');
    await expect(page.getByTestId('streak-count')).toHaveText('5 trận');
  });

  test('?feed=demo replays a live match without any server change', async ({ page }) => {
    await page.clock.install();
    await page.goto('/?feed=demo');
    await expect(page.getByTestId('live-status')).toContainText('Chế độ mô phỏng');
    await page.clock.runFor(16_000);
    await expect(page.getByTestId('provisional')).toBeVisible();
    await page.clock.runFor(40_000);
    await expect(page.getByTestId('streak-count')).toHaveText('6 trận');
  });
});