import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const WCAG_22_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.describe('WCAG 2.2 AA (axe-core)', () => {
  test('dashboard has no violations', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('streak-count')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze();
    expect(results.violations).toEqual([]);
  });

  test('open story dialog has no violations', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: /Mở câu chuyện/ }).first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze();
    expect(results.violations).toEqual([]);
  });

  test('live (demo) state has no violations', async ({ page }) => {
    await page.clock.install();
    await page.goto('/?feed=demo');
    await expect(page.getByTestId('streak-count')).toBeVisible();
    await page.clock.runFor(16_000);
    await expect(page.getByTestId('provisional')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(WCAG_22_AA).analyze();
    expect(results.violations).toEqual([]);
  });
});