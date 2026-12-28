import type { Locator, Page } from '@playwright/test'
import { expect, goOnWithoutInstalling, test } from './fixtures.ts'
import { createExercise, finishPrescription } from './layout.ts'

// Lower than the logging screen needs, as in split screen.
test.use({ viewport: { width: 412, height: 560 } })

const logButton = (page: Page) => page.getByRole('button', { name: 'Log set' })

/** Whether the check button lies above the tab bar with nothing over it, so that a tap reaches it. */
const free = (button: Locator) =>
  button.evaluate((element) => {
    const { top, bottom, left, width, height } = element.getBoundingClientRect()
    const tabBar = document.querySelector('[data-tab-bar]')!.getBoundingClientRect()
    const x = left + width / 2
    // The middle, and near the top and bottom edge.
    return (
      bottom <= tabBar.top &&
      [4, height / 2, height - 4].every((y) =>
        element.contains(document.elementFromPoint(x, top + y)),
      )
    )
  })

/** The check button can be tapped at the top of the page, halfway and at its end. */
async function expectFreeAllTheWay(page: Page) {
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
  expect(max, 'the page scrolls').toBeGreaterThan(0)
  for (const y of [0, max / 2, max]) {
    await page.evaluate((to) => scrollTo(0, to), y)
    expect(await free(logButton(page)), `free at ${y} of ${max}`).toBe(true)
  }
  await page.evaluate(() => scrollTo(0, 0))
}

/** Tabs from the header to the check button: nothing that gets the focus lies behind it. */
async function expectFocusInView(page: Page, key: 'Tab' | 'Shift+Tab') {
  const covered: string[] = []
  for (let step = 0; step < 20; step++) {
    await page.keyboard.press(key)
    const hidden = await page.evaluate(() => {
      const focused = document.activeElement
      const row = document.querySelector('[data-log="check"]')!
      if (!focused || row.contains(focused) || !focused.closest('main')) return undefined
      const { bottom } = focused.getBoundingClientRect()
      return bottom > row.getBoundingClientRect().top + 1
        ? (focused.getAttribute('aria-label') ?? focused.tagName)
        : undefined
    })
    if (hidden) covered.push(hidden)
  }
  expect(covered).toEqual([])
}

test('on a low screen the check button stays above the tab bar', async ({ page, expectScreen }) => {
  await page.goto('/routines/new')
  await goOnWithoutInstalling(page)
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await createExercise(page)
  await page.getByRole('button', { name: /^Pull-up/ }).click()
  await page.getByRole('button', { name: 'Increase rest from' }).click()
  await finishPrescription(page)
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await expectScreen('Pull-up')

  await expectFreeAllTheWay(page)
  await page.getByRole('heading', { name: 'Pull-up' }).click()
  await expectFocusInView(page, 'Tab')

  // Enter in the number still logs the Set, and the rest starts.
  await page.getByRole('textbox', { name: 'Reps' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Set 1, 5 reps' })).toBeVisible()
  await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeVisible()

  // The ring pushed the number down, which kept the focus.
  const number = page.getByRole('textbox', { name: 'Reps' })
  await expect(number).toBeFocused()
  await expect
    .poll(async () => {
      const row = await page.locator('[data-log="check"]').boundingBox()
      const field = await number.boundingBox()
      return field!.y + field!.height - row!.y
    })
    .toBeLessThanOrEqual(1)

  await expectFreeAllTheWay(page)
  // The button is in view already, so the focus on it does not move the page.
  await number.blur()
  await logButton(page).focus()
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await expectFocusInView(page, 'Shift+Tab')
  await page.evaluate(() => scrollTo(0, 0))
  await expectFocusInView(page, 'Tab')

  await page.evaluate(() => scrollTo(0, 0))
  await logButton(page).click()
  await expect(page.getByRole('button', { name: 'Set 2, 5 reps' })).toBeVisible()
})
