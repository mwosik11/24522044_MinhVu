import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { makePng } from './helpers';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

test.describe('WCAG 2.2 AA / European Accessibility Act', () => {
  test('axe finds no violations in the initial, result and dialog states', async ({ page }) => {
    await page.goto('/');
    expect((await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()).violations).toEqual([]);

    await page.getByLabel('Ảnh (JPEG, PNG hoặc WebP)').setInputFiles({ name: 'e.png', mimeType: 'image/png', buffer: makePng(32, 24) });
    await page.getByRole('button', { name: 'Tải lên' }).click();
    await expect(page.getByTestId('upload-status')).toContainText('image/png');
    await page.getByRole('button', { name: 'Tạo tóm tắt' }).click();
    await expect(page.getByTestId('ai-status')).toHaveText('Đã tạo xong tóm tắt.', { timeout: 15_000 });
    expect((await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()).violations).toEqual([]);

    await page.getByRole('button', { name: 'Xem các lớp bảo vệ' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect((await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()).violations).toEqual([]);
  });

  test('every interactive target is at least 44×44 CSS px (2.5.8, EAA)', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: 'Bỏ qua đến nội dung chính' }).focus();
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')]
        .filter((el) => el.offsetParent !== null || el.getClientRects().length > 0)
        .map((el) => ({ el: el.outerHTML.slice(0, 60), ...el.getBoundingClientRect().toJSON() }))
        .filter((r: { width: number; height: number }) => r.width < 44 || r.height < 44),
    );
    expect(small).toEqual([]);
  });

  test('keyboard: skip link works, focus ring is visible, Tab cycles without a trap', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Bỏ qua đến nội dung chính' });
    await expect(skip).toBeFocused();
    const ring = await skip.evaluate((el) => {
      const s = getComputedStyle(el);
      return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) };
    });
    expect(ring.style).toBe('solid');
    expect(ring.width).toBeGreaterThanOrEqual(2);
    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();

    // Tab forward through the whole page and wrap back to the start: nothing holds focus.
    const seen: string[] = [];
    for (let i = 0; i < 25; i += 1) {
      await page.keyboard.press('Tab');
      seen.push(await page.evaluate(() => (document.activeElement ? `${document.activeElement.tagName}:${document.activeElement.textContent?.trim().slice(0, 20) ?? ''}` : 'none')));
    }
    expect(new Set(seen).size).toBeGreaterThanOrEqual(6);
    expect(seen.some((s) => s.startsWith('A:Bỏ qua'))).toBe(true);
  });

  test('dialog: focus moves in, Esc closes it, focus returns to the opener', async ({ page }) => {
    await page.goto('/');
    const opener = page.getByRole('button', { name: 'Xem các lớp bảo vệ' });
    await opener.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Các lớp bảo vệ đang bật' });
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => document.querySelector('dialog')?.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test('upload errors are announced through a status region', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Tải lên' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Hãy chọn một ảnh trước.' })).toBeVisible();
  });
});