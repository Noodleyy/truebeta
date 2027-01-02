import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { createExercise } from './layout.ts'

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
    await createExercise(page)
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

// In a low window the Rest timer is the row of the phone, and the check button sticks to the bottom.
test.describe('in a low window', () => {
  const check = (page: Page) => page.getByRole('button', { name: 'Log set' })
  const timer = (page: Page) => page.getByRole('timer', { name: 'Rest timer' })
  const skip = (page: Page) => page.getByRole('button', { name: 'Skip rest' })
  const ring = (page: Page) => box(page.locator('main .rest-ring'))

  /** One Exercise with a rest, its first Set logged. */
  async function startResting(page: Page) {
    await page.goto('/routines/new')
    await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
    await createExercise(page)
    await page.getByRole('button', { name: /^Pull-up/ }).click()
    await page.getByRole('button', { name: 'Increase rest from' }).click()
    await page.getByRole('button', { name: 'Save routine' }).click()
    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await check(page).click()
    await expect(timer(page)).toBeVisible()
  }

  /** Whether the whole check button is in the window with nothing over it. */
  const free = (page: Page) =>
    check(page).evaluate((element) => {
      const { top, bottom, left, width, height } = element.getBoundingClientRect()
      return (
        top >= 0 &&
        bottom <= innerHeight &&
        [4, height / 2, height - 4].every((y) =>
          element.contains(document.elementFromPoint(left + width / 2, top + y)),
        )
      )
    })

  /** One row: the ring with only the time, the words on its left and Skip rest on its right. */
  async function expectRow(page: Page) {
    await expect(async () => {
      const face = await ring(page)
      const words = await box(timer(page).getByText(/^rest /))
      expect(words.x + words.width).toBeLessThanOrEqual(face.x)
      expect((await box(skip(page))).x).toBeGreaterThanOrEqual(face.x + face.width)
      expect(face.height).toBeGreaterThanOrEqual(112)
      expect(face.height).toBeLessThanOrEqual(192)
    }).toPass()
  }

  /** The words inside the large ring, and Skip rest below it. */
  async function expectLarge(page: Page) {
    await expect(async () => {
      const face = await ring(page)
      const words = await box(timer(page).getByText(/^rest /))
      expect(words.x).toBeGreaterThanOrEqual(face.x)
      expect(words.x + words.width).toBeLessThanOrEqual(face.x + face.width)
      expect((await box(skip(page))).y).toBeGreaterThanOrEqual(face.y + face.height)
    }).toPass()
  }

  test('the whole check button is in view while resting at 1280×720', async ({
    page,
    expectScreen,
  }) => {
    await startResting(page)
    await expectScreen('Pull-up')

    await expectRow(page)
    // Everything fits, so there is nothing to scroll.
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBe(0)
    expect(await free(page)).toBe(true)

    // The row holds up to 800 px high, and changes at once with the window.
    await page.setViewportSize({ width: 1280, height: 800 })
    await expectRow(page)
    await page.setViewportSize({ width: 1280, height: 801 })
    await expectLarge(page)
    expect(await free(page)).toBe(true)
  })

  test('in a very low window the check button sticks to the bottom', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 440 })
    await startResting(page)

    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    expect(max, 'the page scrolls').toBeGreaterThan(0)
    for (const y of [0, max / 2, max]) {
      await page.evaluate((to) => scrollTo(0, to), y)
      expect(await free(page), `free at ${y} of ${max}`).toBe(true)
    }

    // What gets the focus is scrolled clear of it.
    await page.evaluate(() => scrollTo(0, 0))
    // The sidebar is in view already, so the focus on its foot does not move the page.
    await page.getByRole('link', { name: 'Settings' }).focus()
    expect(await page.evaluate(() => scrollY)).toBe(0)
    const set = page.getByRole('button', { name: 'Set 3' })
    await set.focus()
    await expect
      .poll(async () => {
        const row = await box(page.locator('[data-log="check"]'))
        const focused = await box(set)
        return focused.y + focused.height - row.y
      })
      .toBeLessThanOrEqual(1)

    // The floating message with Undo does not cover it.
    await page.getByRole('button', { name: /^Set 1,/ }).click()
    await page.getByRole('button', { name: 'Take back set 1' }).click()
    await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
    await expect.poll(() => free(page)).toBe(true)
  })
})
