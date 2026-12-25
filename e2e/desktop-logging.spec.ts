import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

// Logging on desktop: what only a browser can tell, and the keyboard (docs/screens.md).

const box = async (locator: Locator) => (await locator.boundingBox())!
const aside = (page: Page) => page.getByRole('region', { name: 'Exercises' })
const line = (page: Page) => page.getByText('↑↓ number · ←→ set · Enter log')

/** A Routine of these Exercises, and a Session of it on screen. */
async function start(page: Page, measure: 'Reps' | 'Seconds', ...names: string[]) {
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  for (const name of names) {
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
    await page.getByRole('radio', { name: measure }).check({ force: true })
    await page.getByRole('button', { name: 'Create exercise' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
  }
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await expect(page.getByRole('heading', { level: 1, name: names[0]! })).toBeVisible()
}

test('a Set is logged with the keyboard', { tag: '@smoke' }, async ({ page, expectScreen }) => {
  await start(page, 'Reps', 'Pull-up')
  await expectScreen('Pull-up')

  // The focus is nowhere after the screen changed.
  await page.locator('body').click({ position: { x: 5, y: 5 } })
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowUp')
  await expect(page.getByRole('textbox', { name: 'Reps' })).toHaveValue('6')
  await page.keyboard.press('Enter')

  await expect(page.getByRole('button', { name: 'Set 2, 6 reps' })).toBeVisible()
})

test('the Exercises stand in 20rem beside the Set', async ({ page, expectScreen }) => {
  await start(page, 'Reps', 'Pull-up', 'Row')
  await expectScreen('Pull-up')

  const list = await box(aside(page))
  const check = await box(page.getByRole('button', { name: 'Log set' }))
  expect(list.width).toBe(320)
  expect(list.x).toBeGreaterThan(check.x + check.width)
  await expect(line(page)).toBeVisible()
  expect((await box(line(page))).y).toBeGreaterThan(
    (await box(page.getByRole('link', { name: 'Finish' }))).y,
  )
})

test('Up and Down scroll the page where no shortcut takes them', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 400 })
  await start(page, 'Reps', 'Pull-up')
  await page.getByRole('button', { name: 'RPE, none' }).focus()
  const before = await page.evaluate(() => window.scrollY)

  await page.keyboard.press('ArrowDown')

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before)
})

test('the Hold timer takes the whole window, with large digits', async ({ page }) => {
  await start(page, 'Seconds', 'Plank')
  await page.getByRole('button', { name: 'Start hold timer' }).click()
  const timer = page.getByRole('dialog', { name: 'Hold timer' })

  expect(await box(timer)).toEqual({ x: 0, y: 0, width: 1280, height: 720 })
  // The seconds to take position.
  const digits = timer.getByText(/^\d+$/)
  // min(40vw, 55dvh)
  await expect(digits).toHaveCSS('font-size', '396px')
})

test.describe('on a touch screen', { tag: '@touch' }, () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true })

  test('logging and changing Exercise work by tapping, without the shortcut line', async ({
    page,
    expectScreen,
  }) => {
    await start(page, 'Reps', 'Pull-up', 'Row')
    // What the line goes by: without these this test would say nothing.
    expect(
      await page.evaluate(() => matchMedia('(hover: none) and (pointer: coarse)').matches),
    ).toBe(true)
    await expectScreen('Pull-up')
    await expect(aside(page)).toBeVisible()
    await expect(line(page)).toBeHidden()

    await page.getByRole('button', { name: 'Log set' }).tap()
    await expect(page.getByRole('button', { name: 'Set 1, 5 reps' })).toBeVisible()
    await aside(page).getByRole('button', { name: /^Row/ }).tap()
    await expect(page.getByRole('heading', { level: 1, name: 'Row' })).toBeVisible()
    await page.getByRole('button', { name: 'Log set' }).tap()
    await expect(aside(page).getByRole('button', { name: /^Row/ })).toContainText('1 / 3 sets')
  })
})
