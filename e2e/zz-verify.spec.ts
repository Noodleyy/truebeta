import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { createExercise } from './layout.ts'

// Tooltips and hover: what a mouse, a keyboard and a finger do in a browser (docs/ui.md).

const background = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).backgroundImage)

/** As a mouse does: it moves before it arrives. */
async function moveMouseTo(page: Page, locator: Locator) {
  await page.mouse.move(1, 1)
  await locator.hover()
}

// [DEBUG-h6] Temporary.
for (let run = 1; run <= 8; run++) {
  test(`temporary ${run}: the shade is still there a second later`, async ({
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

      await page.waitForTimeout(1000)
      expect(await background(clickable)).toContain('linear-gradient')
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
}
