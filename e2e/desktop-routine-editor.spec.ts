import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { mainNav } from './layout.ts'

// The Routine editor in the desktop layout: what only a browser can tell. Firefox desktop runs it.

const box = async (locator: Locator) => (await locator.boundingBox())!
const panel = (page: Page) => page.getByRole('region', { name: 'Editing' })
const rows = (page: Page) => page.getByRole('grid', { name: 'Exercises' }).getByRole('row')

async function addExercise(page: Page, name: string) {
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await panel(page).getByRole('textbox', { name: 'New exercise' }).fill(name)
  await panel(page).getByRole('button', { name: 'Create exercise' }).click()
  await expect(panel(page).getByRole('heading', { level: 2, name })).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/routines/new')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})

test('a panel of 24rem stands beside the list, with both ends of a range in it', async ({
  page,
  expectScreen,
}) => {
  await expectScreen('New routine')
  await addExercise(page, 'Pull-up')
  await expectScreen('New routine')

  for (const width of [1024, 1600]) {
    await page.setViewportSize({ width, height: 800 })
    await expect(mainNav(page).getByRole('link', { name: 'Settings' })).toBeVisible()
    const aside = await box(panel(page))
    const list = await box(page.getByRole('grid', { name: 'Exercises' }))
    expect(aside.width).toBe(384)
    expect(aside.x).toBeGreaterThan(list.x + list.width)
    // Nothing sticks out of the window or of the panel.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width,
    )
    for (const range of ['sets', 'reps']) {
      const from = await box(panel(page).getByRole('button', { name: `Decrease ${range} from` }))
      const to = await box(panel(page).getByRole('button', { name: `Decrease ${range} to` }))
      expect(to.y).toBe(from.y)
    }
    for (const range of ['added weight', 'rest']) {
      const from = await box(panel(page).getByRole('button', { name: `Decrease ${range} from` }))
      const to = await box(panel(page).getByRole('button', { name: `Decrease ${range} to` }))
      expect(to.y).toBe(from.y)
      expect(to.x + 150).toBeLessThan(aside.x + aside.width)
    }
  }
})

test('a row is dragged to reorder, with a grab cursor and a hover', async ({ page }) => {
  for (const name of ['Pull-up', 'Dip', 'Curl']) await addExercise(page, name)

  const first = rows(page).filter({ hasText: 'Pull-up' })
  await expect(first).toHaveCSS('cursor', 'grab')
  await expect(first.getByRole('button', { name: /^Pull-up/ })).toHaveCSS('cursor', 'grab')
  const before = await first.evaluate((row) => getComputedStyle(row).backgroundColor)
  await first.hover()
  expect(await first.evaluate((row) => getComputedStyle(row).backgroundColor)).not.toBe(before)

  const curl = rows(page).filter({ hasText: 'Curl' })
  const { width, height } = await box(curl)
  // By the row itself, where its name is.
  await first
    .getByRole('button', { name: /^Pull-up/ })
    .dragTo(curl, { targetPosition: { x: width / 2, y: height - 4 } })
  await expect(rows(page)).toContainText(['Dip', 'Curl', 'Pull-up'])
})

test('the focus goes to the panel and Escape brings it back to the row', async ({ page }) => {
  await addExercise(page, 'Pull-up')
  await addExercise(page, 'Dip')
  const row = page.getByRole('button', { name: /^Pull-up/ })

  await row.click()
  await expect(panel(page)).toBeFocused()
  await expect(row).toHaveAttribute('aria-current', 'true')
  await page.keyboard.press('Escape')
  await expect(row).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(panel(page)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(panel(page).getByRole('textbox', { name: 'Exercise name' })).toBeFocused()
})
