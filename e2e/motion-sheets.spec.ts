import type { Page } from '@playwright/test'
import { expect, goOnWithoutInstalling, test } from './fixtures.ts'
import { createExercise, isDesktop } from './layout.ts'

/** What leaves after a sheet or the Hold timer has closed. */
const copy = (page: Page) => page.locator('[data-leaving]')

/**
 * Keeps the name of every movement that starts in an opening or a leaving, and stops what leaves
 * where it starts, until `finishMovements`.
 */
async function watchMovements(page: Page) {
  await page.evaluate(() => {
    const seen: string[] = []
    Object.assign(window, { seenMovements: seen })
    new MutationObserver(() => {
      for (const animation of document.getAnimations()) {
        const { animationName } = animation as CSSAnimation
        if (!seen.includes(animationName)) seen.push(animationName)
        if (document.querySelector('[data-leaving]')) animation.pause()
      }
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributeFilter: ['data-enter'],
    })
  })
}

/** The movements since the last call. */
const movements = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { seenMovements: string[] }).seenMovements.splice(0).sort(),
  )

const finishMovements = (page: Page) =>
  page.evaluate(() => document.getAnimations().forEach((animation) => animation.finish()))

/** The logging screen of a hold, whose sheets are dialogs at every width. */
async function startHold(page: Page) {
  await page.goto('/routines/new')
  await goOnWithoutInstalling(page)
  await page.getByRole('textbox', { name: 'Name' }).fill('Core')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Plank')
  await page.getByText('Seconds', { exact: true }).click()
  await createExercise(page)
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Core' }).click()
  await expect(page.getByRole('button', { name: 'Start hold timer' })).toBeVisible()
}

const noteButton = (page: Page) => page.getByRole('button', { name: /^Exercise note/ })
const noteSheet = (page: Page) => page.getByRole('dialog', { name: 'Exercise note' })

test('a sheet opens and closes', { tag: '@smoke' }, async ({ page, expectSheet }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await startHold(page)
  const open = noteButton(page)
  const sheet = noteSheet(page)

  await open.click()
  await expectSheet('Exercise note')
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toBeHidden()
  await expect(open).toBeFocused()

  await open.click()
  await expect(sheet).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(open).toBeFocused()
  await expect(copy(page)).toHaveCount(0)
})

test('the app can be used while what closed leaves, which is then gone', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await startHold(page)
  // So low that the sheet scrolls.
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 240 })
  await watchMovements(page)
  const open = noteButton(page)
  const sheet = noteSheet(page)
  const [opening, leaving] = isDesktop(page)
    ? [['sheet-fade-in'], ['sheet-fade-out']]
    : [
        ['sheet-fade-in', 'sheet-in'],
        ['sheet-fade-out', 'sheet-out'],
      ]

  await open.click()
  await expect(sheet).toBeVisible()
  await expect.poll(() => movements(page)).toEqual(opening)
  await sheet.getByRole('textbox', { name: 'Note' }).fill('Slow and even')
  const scrolled = await sheet.evaluate((dialog) => {
    dialog.scrollTop = dialog.scrollHeight
    return dialog.scrollTop
  })
  expect(scrolled).toBeGreaterThan(0)
  // What was seen again while typing, after the sheet had come in.
  await movements(page)
  await page.keyboard.press('Escape')

  await expect(copy(page)).toHaveCount(1)
  await expect.poll(() => movements(page)).toEqual(leaving)
  await expect(sheet).toBeHidden()
  await expect(open).toBeFocused()
  await expect(copy(page)).toHaveAttribute('aria-hidden', 'true')
  await expect(copy(page)).toHaveAttribute('inert')
  await expect(copy(page).locator('[id], [name]')).toHaveCount(0)
  await expect(copy(page).locator('textarea')).toHaveValue('Slow and even')
  expect(await copy(page).evaluate((dialog) => dialog.scrollTop)).toBe(scrolled)

  // Under the copy, which still stands where the sheet was.
  await open.click()
  await expect(sheet).toBeVisible()
  await finishMovements(page)
  await expect(copy(page)).toHaveCount(0)
  await sheet.getByRole('button', { name: 'Close' }).click()
  await finishMovements(page)
  await expect(copy(page)).toHaveCount(0)

  // Saving closes a sheet too.
  await page.getByRole('button', { name: /^Added weight/ }).click()
  const weight = page.getByRole('dialog', { name: 'Added weight' })
  await weight.getByRole('textbox').fill('5')
  await movements(page)
  await weight.getByRole('button', { name: 'Done' }).click()
  await expect(copy(page).locator('input')).toHaveValue('5')
  await expect.poll(() => movements(page)).toEqual(leaving)
  await finishMovements(page)
  await expect(copy(page)).toHaveCount(0)

  // The Hold timer fades, at every width.
  const start = page.getByRole('button', { name: 'Start hold timer' })
  await start.click()
  const timer = page.getByRole('dialog', { name: 'Hold timer' })
  await expect(timer).toBeVisible()
  await expect.poll(() => movements(page)).toEqual(['sheet-fade-in'])
  await page.keyboard.press('Escape')
  await expect(copy(page)).toContainText('Get ready')
  await expect.poll(() => movements(page)).toEqual(['sheet-fade-out'])
  await expect(timer).toBeHidden()
  await expect(start).toBeFocused()
  await finishMovements(page)
  await expect(copy(page)).toHaveCount(0)
})

test('with reduced motion a sheet appears and disappears at once', async ({ page }) => {
  await startHold(page)
  await watchMovements(page)
  const sheet = noteSheet(page)

  await noteButton(page).click()
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: 'Close' }).click()
  await expect(sheet).toBeHidden()
  await expect(copy(page)).toHaveCount(0)
  expect(await movements(page)).toEqual([])
})

test('a sheet that closes by changing screen moves with its screen only', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await startHold(page)
  await noteButton(page).click()
  await expect(noteSheet(page)).toBeVisible()
  // Every movement of a screen and every copy from here on, however short.
  await page.evaluate(() => {
    const seen = { screenMoves: [] as string[], copies: 0 }
    Object.assign(window, { seen })
    new MutationObserver((records) => {
      const { move } = document.documentElement.dataset
      if (move && !seen.screenMoves.includes(move)) seen.screenMoves.push(move)
      for (const { addedNodes } of records)
        for (const node of addedNodes)
          if (node instanceof HTMLElement && node.dataset['leaving']) seen.copies += 1
    }).observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributeFilter: ['data-move'],
    })
  })

  // A sheet leaves no link out of its screen but the history.
  await page.goBack()
  await expect(noteSheet(page)).toBeHidden()
  await expect(page.getByRole('button', { name: 'Start hold timer' })).toBeHidden()
  const seen = await page.evaluate(
    () => (window as unknown as { seen: { screenMoves: string[]; copies: number } }).seen,
  )
  expect(seen.screenMoves).toHaveLength(1)
  expect(seen.copies).toBe(0)
})
