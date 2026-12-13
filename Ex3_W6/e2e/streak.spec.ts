import { expect, type Page, test } from '@playwright/test'

/**
 * A <dl> pairs each <dt> with the <dd> that follows it, and that pairing is not
 * exposed as an accessible name, so a sibling locator is the clearest option.
 */
function stat(page: Page, label: string) {
  return page.locator('dt', { hasText: label }).locator('xpath=following-sibling::dd[1]')
}

async function recordResult(
  page: Page,
  result: { kickoff: string; opponent: string; venue: 'Home' | 'Away'; goalsFor: number; goalsAgainst: number },
) {
  await page.getByLabel('Kickoff date').fill(result.kickoff)
  await page.getByLabel('Opponent', { exact: true }).fill(result.opponent)
  await page.getByLabel('Venue').selectOption({ label: result.venue })
  await page.getByLabel('Man Dan FC goals').fill(String(result.goalsFor))
  await page.getByLabel('Opponent goals').fill(String(result.goalsAgainst))
  await page.getByRole('button', { name: 'Record result' }).click()
}

test.describe('streak tracker', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1, name: /Man Dan FC/ })).toBeVisible()
  })

  test('shows the seeded season', async ({ page }) => {
    await expect(stat(page, 'Current losing streak')).toHaveText('4')
    await expect(stat(page, 'Longest losing streak')).toHaveText('4')
    await expect(stat(page, 'Record (W–D–L)')).toHaveText('1–1–5')
    const table = page.getByRole('table', { name: 'All results, newest first' })
    // 1 header row + 7 matches
    await expect(table.getByRole('row')).toHaveCount(8)
    await expect(table.getByRole('row').nth(1)).toContainText('Ashford Albion')
  })

  test('recording a new loss extends the current streak', async ({ page }) => {
    await recordResult(page, {
      kickoff: '2026-10-03',
      opponent: 'Harbor City',
      venue: 'Away',
      goalsFor: 0,
      goalsAgainst: 2,
    })

    await expect(page.getByRole('status')).toHaveText('Recorded a loss against Harbor City.')
    await expect(stat(page, 'Current losing streak')).toHaveText('5')
    await expect(stat(page, 'Longest losing streak')).toHaveText('5')
    await expect(page.getByRole('row').nth(1)).toContainText('Harbor City')
  })

  test('regression: a late entry for an earlier date keeps the current streak', async ({ page }) => {
    await recordResult(page, {
      kickoff: '2026-08-08',
      opponent: 'Northgate United',
      venue: 'Home',
      goalsFor: 3,
      goalsAgainst: 0,
    })

    await expect(page.getByRole('status')).toHaveText('Recorded a win against Northgate United.')
    await expect(stat(page, 'Current losing streak')).toHaveText('4')
    await expect(stat(page, 'Record (W–D–L)')).toHaveText('2–1–5')
    // The oldest match sits at the bottom of a newest-first table
    await expect(page.getByRole('row').last()).toContainText('Northgate United')
  })

  test('an empty submit shows errors and moves focus to the first invalid field', async ({ page }) => {
    await page.getByRole('button', { name: 'Record result' }).click()

    const kickoff = page.getByLabel('Kickoff date')
    await expect(kickoff).toBeFocused()
    await expect(kickoff).toHaveAttribute('aria-invalid', 'true')
    await expect(kickoff).toHaveAccessibleDescription('Enter the kickoff date.')
    await expect(stat(page, 'Current losing streak')).toHaveText('4')
  })

  test('the form can be completed with the keyboard alone', async ({ page }) => {
    // Native date pickers handle Tab differently in every browser, so set the date directly
    await page.getByLabel('Kickoff date').fill('2026-10-03')

    const opponent = page.getByLabel('Opponent', { exact: true })
    await opponent.focus()
    await page.keyboard.type('Kingsway Town')
    await page.keyboard.press('Tab')
    await expect(page.getByLabel('Venue')).toBeFocused()
    await page.keyboard.press('Tab')
    await expect(page.getByLabel('Man Dan FC goals')).toBeFocused()
    await page.keyboard.type('1')
    await page.keyboard.press('Tab')
    await expect(page.getByLabel('Opponent goals')).toBeFocused()
    await page.keyboard.type('1')
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Record result' })).toBeFocused()
    await page.keyboard.press('Enter')

    await expect(page.getByRole('status')).toHaveText('Recorded a draw against Kingsway Town.')
    await expect(stat(page, 'Current losing streak')).toHaveText('0')
  })
})

test('shows an alert when the season data cannot be loaded', async ({ page }) => {
  await page.route('**/matches.json', (route) => route.fulfill({ status: 500, body: 'Server error' }))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('HTTP 500')
})