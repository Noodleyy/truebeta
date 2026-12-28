import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { createExercise, finishPrescription, isDesktop, mainNav } from './layout.ts'

// What can be pressed answers a finger or a mouse button (docs/ui.md, "Motion").

/** Presses on the middle and holds. `release` lets go elsewhere, so that nothing is clicked. */
async function press(page: Page, locator: Locator) {
  await locator.scrollIntoViewIfNeeded()
  const { x, y, width, height } = (await locator.boundingBox())!
  await page.mouse.move(x + width / 2, y + height / 2)
  await page.mouse.down()
}

async function release(page: Page) {
  await page.mouse.move(0, 0)
  await page.mouse.up()
}

/** A shade of the own text colour lies over it: the 14% of a press, not the 8% of a hover. */
const expectShade = (locator: Locator) => expect(locator).toHaveCSS('background-image', /0\.14/)

async function makeRoutine(page: Page) {
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await createExercise(page)
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expect(page.getByRole('button', { name: 'Start Pull day' })).toBeVisible()
}

/** The editor of the Routine. On desktop the sidebar has its name too. */
const openRoutine = (page: Page) =>
  page.getByRole('list', { name: 'Routines' }).getByRole('link').click()

test.describe('with movement', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  })

  /** From 1024 px nothing moves: there is only the shade. */
  const scaled = (page: Page, scale: string) => (isDesktop(page) ? 'none' : scale)

  test('a small button shrinks more than a wide one and a card, and both darken', async ({
    page,
    expectScreen,
  }) => {
    await makeRoutine(page)
    await expectScreen('Home')

    const play = page.getByRole('button', { name: 'Start Pull day' })
    await press(page, play)
    // Filled in the Routine colour.
    await expectShade(play)
    await expect(play).toHaveCSS('scale', scaled(page, '0.88'))
    await release(page)
    await expect(play).toHaveCSS('scale', 'none')
    await expect(play).toHaveCSS('background-image', 'none')

    await page.goto('/settings')
    await expectScreen('Settings')
    const darkChoice = page.getByRole('radio', { name: 'Dark' }).locator('..')
    await press(page, darkChoice)
    await expectShade(darkChoice)
    await expect(darkChoice).toHaveCSS('scale', scaled(page, '0.96'))
    await release(page)
  })

  test('a card that is one link gives way as a whole, a row in a shared card only darkens', async ({
    page,
    expectScreen,
  }) => {
    test.slow()
    // The hologram of the first Routine.
    await page.goto('/')
    await expectScreen('Home')
    const hologram = page.getByRole('main').getByRole('link', { name: /first routine/i })
    await press(page, hologram)
    await expectShade(hologram)
    await expect(hologram).toHaveCSS('scale', scaled(page, '0.96'))
    await release(page)

    await makeRoutine(page)
    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await expectScreen('Pull-up')
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: 'Set 1, 5 reps' })).toBeVisible()
    await page.goto('/history')
    await expectScreen('History')
    const card = page.getByRole('list', { name: 'Sessions' }).getByRole('listitem')
    const link = card.getByRole('link')
    await press(page, link)
    await expectShade(link)
    await expect(card).toHaveCSS('scale', scaled(page, '0.96'))
    await expect(link).toHaveCSS('scale', 'none')
    await release(page)

    // In the editor of a Routine, the rows share a card.
    await page.goto('/')
    await openRoutine(page)
    await expectScreen('Edit routine')
    const row = page.getByRole('button', { name: /^Pull-up/ })
    await press(page, row)
    await expectShade(row)
    await expect(row).toHaveCSS('scale', 'none')
    // Its quieter line is drawn in full, so that it keeps its contrast under the shade.
    const colour = await row.evaluate((element) => getComputedStyle(element).color)
    await expect(row.locator('span').last()).toHaveCSS('color', colour)
    await release(page)
  })

  for (const [what, path, role, name, scale, then] of [
    ['a small button', '/', 'button', 'Start Pull day', '0.88', 'Pull-up'],
    ['the hologram', '/', 'link', 'Your first routine', '0.96', 'New routine'],
  ] as const) {
    test(`a press at the very edge of ${what} still counts`, async ({ page, expectScreen }) => {
      if (role === 'button') await makeRoutine(page)
      await page.goto(path)
      await expectScreen('Home')
      const pressed = page.getByRole('main').getByRole(role, { name })
      const { x, y, height } = (await pressed.boundingBox())!

      await page.mouse.move(x + 1, y + height / 2)
      await page.mouse.down()
      await expect(pressed).toHaveCSS('scale', scaled(page, scale))
      await page.mouse.up()

      await expectScreen(then)
    })
  }

  test('the closed Archived card gives way as a whole', async ({ page, expectScreen }) => {
    // Several scans, each in light and dark and in both Palettes.
    test.slow()
    await makeRoutine(page)
    // Once used, a Routine is archived and not deleted.
    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: 'Set 1, 5 reps' })).toBeVisible()
    await page.goto('/')
    await openRoutine(page)
    await page.getByRole('button', { name: 'Archive routine' }).click()
    await expectScreen('Home')

    const summary = page.getByText('Archived', { exact: true })
    const card = page.getByRole('group').filter({ has: summary })
    await press(page, summary)
    await expectShade(summary)
    await expect(card).toHaveCSS('scale', scaled(page, '0.96'))
    await expect(summary).toHaveCSS('scale', 'none')
    await release(page)

    // Open, it is the first row of a shared card.
    await summary.click()
    await press(page, summary)
    await expectShade(summary)
    await expect(card).toHaveCSS('scale', 'none')
    await release(page)
  })

  test('a tab held down makes the page no wider and no taller', async ({ page, expectScreen }) => {
    test.skip(isDesktop(page), 'the desktop layout has no tabs')
    await page.goto('/')
    await expectScreen('Home')
    const size = () =>
      page.evaluate(() => {
        const { scrollWidth, scrollHeight } = document.documentElement
        return { scrollWidth, scrollHeight }
      })
    const before = await size()

    for (const name of ['Home', 'History', 'Progress']) {
      const tab = mainNav(page).getByRole('link', { name })
      await press(page, tab)
      await expectShade(tab)
      // Back to the start of the shrinking, where the area that keeps the old size reaches furthest.
      await tab.evaluate((element) => {
        for (const animation of element.getAnimations()) {
          animation.pause()
          animation.currentTime = 0
        }
      })
      expect(await size(), name).toEqual(before)
      await tab.evaluate((element) =>
        element.getAnimations().forEach((animation) => animation.finish()),
      )
      await release(page)
    }
  })

  test('rows are still dragged, and choices and steppers still work', async ({
    page,
    expectScreen,
  }) => {
    test.slow()
    await makeRoutine(page)
    await openRoutine(page)
    await expectScreen('Edit routine')
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill('Dip')
    await createExercise(page)
    const rows = page.getByRole('grid').getByRole('row')
    await expect(rows).toHaveText([/Pull-up/, /Dip/])

    // By its handle, which lets the pointer through to the row (docs/ui.md).
    await rows.last().dragTo(rows.first(), {
      sourcePosition: { x: 24, y: 28 },
      targetPosition: { x: 100, y: 5 },
    })
    await expect(rows).toHaveText([/Dip/, /Pull-up/])

    await page.getByRole('button', { name: /^Dip/ }).click()
    await page.getByRole('button', { name: 'Increase sets to' }).click()
    await finishPrescription(page)
    await expect(rows.first()).toContainText('3–4 × 5')

    await page.goto('/settings')
    const dark = page.getByRole('radio', { name: 'Dark' })
    await dark.locator('..').click()
    await expect(dark).toBeChecked()
    await expectScreen('Settings')
  })

  test('a disabled button does not react, and a tap has no grey flash of its own', async ({
    page,
    expectScreen,
  }) => {
    await makeRoutine(page)
    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await expectScreen('Pull-up')
    await page.getByRole('textbox', { name: 'Reps' }).fill('')
    const check = page.getByRole('button', { name: 'Log set' })
    await expect(check).toBeDisabled()

    await press(page, check)
    await expect(check).toHaveCSS('background-image', 'none')
    await expect(check).toHaveCSS('scale', 'none')
    await release(page)

    // Only Chromium and Safari know the property.
    const flash = await check.evaluate((element) =>
      getComputedStyle(element).getPropertyValue('-webkit-tap-highlight-color'),
    )
    expect(['', 'rgba(0, 0, 0, 0)']).toContain(flash)
  })
})

test('with reduced motion a press only darkens', async ({ page, expectScreen }) => {
  await makeRoutine(page)
  await expectScreen('Home')
  const play = page.getByRole('button', { name: 'Start Pull day' })

  await press(page, play)

  await expectShade(play)
  await expect(play).toHaveCSS('scale', 'none')
  await release(page)
})
