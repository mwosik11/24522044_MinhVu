import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

// WCAG 2.2 Level A and AA rules shipped with axe-core
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

test.describe('accessibility (axe, WCAG 2.2 AA)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('table', { name: 'All results, newest first' })).toBeVisible()
  })

  test('the loaded page has no violations', async ({ page }) => {
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
    expect(results.violations).toEqual([])
  })

  test('the form in its error state has no violations', async ({ page }) => {
    await page.getByRole('button', { name: 'Record result' }).click()
    await expect(page.getByLabel('Kickoff date')).toHaveAttribute('aria-invalid', 'true')
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
    expect(results.violations).toEqual([])
  })
})