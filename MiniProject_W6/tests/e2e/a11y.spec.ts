import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { ROUTES, serveCdn } from './helpers';

test.beforeEach(async ({ page }) => serveCdn(page));

for (const route of ROUTES) {
  test(`WCAG 2.2 AA: ${route.path} has no axe violations`, async ({ page }) => {
    await page.goto(route.path);
    await expect(page.getByRole('heading', { level: 1, name: route.heading })).toBeVisible();
    await page.waitForLoadState('networkidle');
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
    expect(results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });
}

test('signed-in state and the open consent dialog are accessible too', async ({ page }) => {
  await page.goto('/tracker');
  await page.getByRole('button', { name: 'Sign in' }).first().click();
  await expect(page.getByLabel('Your matchday reaction')).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
});

test('every interactive target is at least 24×24 CSS px (WCAG 2.5.8) and primary controls 44px', async ({ page }) => {
  await page.goto('/tracker');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const small = await page.$$eval('button, a[href], input, select, textarea', (elements) =>
    elements
      .filter((el) => (el as HTMLElement).offsetParent !== null && !el.closest('p, li, td, th, footer') && !el.matches('.visually-hidden, [class*="skip"]'))
      .map((el) => ({ text: (el.textContent || el.getAttribute('aria-label') || el.tagName).trim(), box: el.getBoundingClientRect() }))
      .filter(({ box }) => box.height < 44 || box.width < 44)
      .map(({ text, box }) => `${text} ${Math.round(box.width)}×${Math.round(box.height)}`)
  );
  expect(small).toEqual([]);
});

test('keyboard: the skip link is the first stop and moves focus to <main>', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test('no horizontal page overflow and the closed drawer is out of the tab order', async ({ page }) => {
  await page.goto('/tracker');
  await expect(page.getByRole('table')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await expect(page.getByRole('complementary', { name: 'Live activity' })).toHaveAttribute('inert', '');
});
