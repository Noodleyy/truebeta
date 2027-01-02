import type { Locator, Page } from '@playwright/test'
import { expect, expectNoAxeViolations, test } from './fixtures.ts'
import { createExercise } from './layout.ts'

// Tooltips and hover: what a mouse, a keyboard and a finger do in a browser (docs/ui.md).

const tooltip = (page: Page) => page.getByRole('tooltip')
const background = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).backgroundImage)

/** As a mouse does: it moves before it arrives. */
async function moveMouseTo(page: Page, locator: Locator) {
  await page.mouse.move(1, 1)
  await locator.hover()
}

test(
  'an icon button tells its name under the mouse and on keyboard focus',
  { tag: '@smoke' },
  async ({ page, expectScreen }) => {
    await page.goto('/routines/new')
    await expectScreen('New routine')
    const button = page.getByRole('button', { name: 'Icon and colour' })

    await moveMouseTo(page, button)

    await expect(tooltip(page)).toHaveText('Icon and colour')
    // With the tooltip open: the CSP fixture sees whether a <style> was added, and axe scans it.
    await expectNoAxeViolations(page)
    expect(await page.locator('style').count()).toBe(0)
    await page.keyboard.press('Escape')
    await expect(tooltip(page)).toBeHidden()

    await page.getByRole('link', { name: 'Back' }).focus()
    // First the button above the name, which has its words and so no tooltip.
    await page.keyboard.press('Tab')
    await expect(page.getByRole('button', { name: 'Paste a shared routine' })).toBeFocused()
    await expect(tooltip(page)).toBeHidden()
    await page.keyboard.press('Tab')
    await expect(button).toBeFocused()
    await expect(tooltip(page)).toHaveText('Icon and colour')
  },
)

test('in a dialog the tooltip shows on top, and Escape takes it away before the dialog', async ({
  page,
  expectSheet,
}) => {
  // Below 1024 px too: tooltips go by the mouse and the keyboard, not by the width.
  await page.setViewportSize({ width: 800, height: 700 })
  await page.goto('/routines/new')
  await page.getByRole('button', { name: 'Add exercise' }).press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Add exercise' })
  const close = dialog.getByRole('button', { name: 'Close' })
  await expect(close).toBeVisible()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Shift+Tab')
  await expect(close).toBeFocused()

  await expect(tooltip(page)).toHaveText('Close')
  await expectSheet('Add exercise')
  // Nothing lies over it, and it is inside the window.
  expect(
    await tooltip(page).evaluate((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return element.contains(document.elementFromPoint(x + width / 2, y + height / 2))
    }),
  ).toBe(true)
  // Right above its button.
  const tip = (await tooltip(page).boundingBox())!
  const button = (await close.boundingBox())!
  expect(Math.abs(tip.x + tip.width / 2 - (button.x + button.width / 2))).toBeLessThan(40)
  expect(Math.abs(button.y - (tip.y + tip.height))).toBeLessThan(12)

  await page.keyboard.press('Escape')
  await expect(tooltip(page)).toBeHidden()
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})

test('what can be clicked gets a shade and a pointer, and a disabled button does not', async ({
  page,
  expectScreen,
}) => {
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await createExercise(page)
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expectScreen('Home')

  for (const clickable of [
    page.getByRole('link', { name: /^Pull day/ }),
    page.getByRole('button', { name: 'Start Pull day' }),
    page.getByRole('link', { name: 'History' }),
  ]) {
    const before = (await clickable.boundingBox())!
    expect(await background(clickable)).toBe('none')

    await moveMouseTo(page, clickable)

    // Firefox may draw the shade a moment after the hover returns.
    await expect.poll(() => background(clickable)).toContain('linear-gradient')
    await expect(clickable).toHaveCSS('cursor', 'pointer')
    expect(await clickable.boundingBox()).toEqual(before)
  }

  await page.getByRole('button', { name: 'Start Pull day' }).click()
  const check = page.getByRole('button', { name: 'Log set' })
  await page.getByRole('textbox', { name: 'Reps' }).fill('')
  await expect(check).toBeDisabled()
  await moveMouseTo(page, check)
  expect(await background(check)).toBe('none')
  await expect(check).toHaveCSS('cursor', 'default')
})

test.describe('on a touch screen', { tag: '@touch' }, () => {
  test.use({
    viewport: { width: 1180, height: 820 },
    hasTouch: true,
    isMobile: true,
  })

  test('tapping an icon button opens no tooltip', async ({ page, expectScreen }) => {
    await page.goto('/routines/new')
    expect(
      await page.evaluate(() => matchMedia('(hover: none) and (pointer: coarse)').matches),
    ).toBe(true)
    await expectScreen('New routine')

    await page.getByRole('button', { name: 'Icon and colour' }).tap()
    await expect(page.getByRole('region', { name: 'Editing' })).toContainText('Icon and colour')
    // Longer than a tooltip waits.
    await page.waitForTimeout(1000)

    await expect(tooltip(page)).toBeHidden()
  })
})
