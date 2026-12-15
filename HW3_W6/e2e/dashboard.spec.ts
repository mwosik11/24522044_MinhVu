import { expect, test } from '@playwright/test';

test.describe('Man Dan FC dashboard (production build)', () => {
  test('shows the losing streak and the 2nd-from-bottom delta', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Man Dan FC/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Man Dan FC/);
    await expect(page.getByTestId('streak-count')).toHaveText('5 trận');
    await expect(page.getByTestId('focus-position')).toHaveText('18');
    await expect(page.getByTestId('delta-second-bottom')).toHaveText('+3 điểm');
    await expect(page.getByTestId('zone-status')).toContainText('Nhóm xuống hạng');
    await expect(page.getByRole('table').getByRole('row')).toHaveCount(21);
    await expect(page.getByTestId('row-man-dan')).toHaveAttribute('aria-current', 'true');
  });

  test('skip link moves keyboard focus to the main content', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Bỏ qua đến nội dung chính' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
  });

  test('fan stories: keyboard open, browse, Escape closes and focus returns', async ({ page }) => {
    await page.goto('/');
    const opener = page.getByRole('button', { name: /Linh Fan Cứng/ });
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText('Câu chuyện 2/5');
    await page.keyboard.press('ArrowRight');
    await expect(dialog).toContainText('Câu chuyện 3/5');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test('does not download the Sentry SDK when no DSN is configured', async ({ page }) => {
    const scripts: string[] = [];
    page.on('request', (r) => {
      if (r.resourceType() === 'script') scripts.push(r.url());
    });
    await page.goto('/');
    await expect(page.getByTestId('streak-count')).toBeVisible();
    expect(scripts).toHaveLength(1);
  });
});