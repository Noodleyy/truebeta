import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { mainNav } from './layout.ts'

// History and Progress in the desktop layout (docs/screens.md): the list beside the content. What
// needs no browser is in the component tests.

const box = async (locator: Locator) => (await locator.boundingBox())!

/** A Routine of one Exercise, and this many Sessions of it with one Set. */
async function logSessions(page: Page, count: number) {
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await page.getByRole('button', { name: 'Create exercise' }).click()
  await page.getByRole('button', { name: 'Save routine' }).click()
  for (let session = 0; session < count; session++) {
    await mainNav(page).getByRole('link', { name: 'Home' }).click()
    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: /^Set 1, 5/ })).toBeVisible()
  }
}

const sessions = (page: Page) => page.getByRole('list', { name: 'Sessions' })
/** The two sides of the surface, which have no role of their own. */
const listSide = (page: Page) => page.locator('main > div').first()
const contentSide = (page: Page) => page.locator('main > div').nth(1)

for (const [window, width] of [
  [1024, 272],
  [1280, 330],
  [1600, 345],
] as const) {
  test(`at ${window} px the list is ${width} px wide, on one surface with the summary`, async ({
    page,
    expectScreen,
  }) => {
    await page.setViewportSize({ width: window, height: 800 })
    await logSessions(page, 1)
    await mainNav(page).getByRole('link', { name: 'History' }).click()
    await expectScreen('History')

    const content = await box(page.getByRole('main'))
    // The list and then the summary, with the line on the left of the latter.
    const [list, summary] = [await box(listSide(page)), await box(contentSide(page))]
    // 34%, at least 17rem and at most 22rem.
    expect(Math.abs(list.width - Math.min(352, Math.max(272, content.width * 0.34)))).toBeLessThan(
      1,
    )
    expect(Math.abs(list.width - width)).toBeLessThan(10)
    expect(summary.x).toBeCloseTo(list.x + list.width, 0)
    expect(summary.height).toBe(content.height)
    await expect(contentSide(page)).toHaveCSS('border-left-width', '1px')
  })
}

test('the list stays in view and scrolls by itself, the chosen row marked', async ({
  page,
  expectScreen,
}) => {
  // Many axe scans, each in light and dark.
  test.slow()
  await page.setViewportSize({ width: 1280, height: 420 })
  await logSessions(page, 5)
  await mainNav(page).getByRole('link', { name: 'History' }).click()
  await expectScreen('History')
  const rows = sessions(page).getByRole('link')
  await expect(rows.first()).toHaveAttribute('aria-current', 'true')

  // The last row is reached by scrolling the list alone.
  await rows.last().scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await rows.last().click()
  await expect(rows.last()).toHaveAttribute('aria-current', 'true')
  await expect(rows.last()).toBeFocused()
  await expectScreen('History')

  // The list is where it was, however far the page scrolls.
  const list = listSide(page)
  await page.mouse.move(900, 300)
  await page.mouse.wheel(0, 5000)
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50)
  await expect.poll(async () => (await box(list)).y).toBe(20)

  // Deleting shows the newest one, and the message floats over both sides.
  await page.getByRole('button', { name: 'Delete session' }).click()
  await expect(page).toHaveURL(/\/history$/)
  await expect(rows.first()).toHaveAttribute('aria-current', 'true')
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(rows).toHaveCount(5)
})

test('the charts are 22rem tall', async ({ page, expectScreen }) => {
  await logSessions(page, 1)
  await mainNav(page).getByRole('link', { name: 'Progress' }).click()
  const chart = page.getByRole('figure', { name: 'Pull-up, best Set per Session' })
  await expect(chart.locator('.recharts-line-dot')).toHaveCount(1)
  await expectScreen('Progress')

  expect((await box(chart)).height).toBe(352)
})
