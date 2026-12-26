import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { createExercise, expectEditing, isDesktop } from './layout.ts'

/** What was animated, and how: the properties, and whether it was a copy on its way out. */
interface Move {
  leaving: boolean
  properties: string[]
}

/** Keeps every animation that the app starts, however short it is. */
async function watchMoves(page: Page) {
  await page.addInitScript(() => {
    const moves: Move[] = []
    Object.assign(window, { moves })
    const animate = Object.getOwnPropertyDescriptor(Element.prototype, 'animate')!
      .value as Element['animate']
    Element.prototype.animate = function (this: Element, keyframes, options) {
      moves.push({
        leaving: !!this.closest('x-leaving'),
        properties: Object.keys(Array.isArray(keyframes) ? keyframes[0]! : keyframes!),
      })
      return animate.call(this, keyframes, options)
    }
  })
}

const movesOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { moves: Move[] }).moves.splice(0))

/** Two Exercises that nothing uses, in the list to add one from, where they can be deleted. */
async function chooseFromTwoUnused(page: Page) {
  await page.goto('/routines/new')
  for (const name of ['Dip', 'Plank']) {
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
    await createExercise(page)
  }
  // Without the draft that holds them.
  await page.getByRole('link', { name: 'Home' }).click()
  await page.getByRole('link', { name: 'New routine' }).click()
  await page.getByRole('button', { name: 'Add exercise' }).click()
  const list = page.getByRole('list', { name: 'Your exercises' })
  await expect(list.getByRole('listitem')).toHaveCount(2)
  return list
}

test('an item is removed and brought back with Undo', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  await watchMoves(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const list = await chooseFromTwoUnused(page)
  const full = !isDesktop(page)
  await movesOf(page)

  await page.getByRole('button', { name: 'Delete Dip' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeFocused()
  const removing = await movesOf(page)
  // The item goes, the message comes, and on a phone the other item and the height follow.
  expect(removing.filter((move) => move.leaving).flatMap((move) => move.properties)).toEqual(
    full ? ['opacity', 'scale'] : ['opacity'],
  )
  const moved = removing.flatMap((move) => move.properties)
  expect(moved.includes('translate')).toBe(full)
  expect(moved.includes('height')).toBe(full)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(list.getByRole('listitem')).toHaveText(['Dip', 'Plank'])
  await expect(page.getByRole('button', { name: 'Undo' })).toBeHidden()
  const undoing = await movesOf(page)
  expect(undoing.some((move) => !move.leaving && move.properties.includes('scale'))).toBe(full)
  expect(undoing.some((move) => move.leaving)).toBe(true)
  await expect(page.locator('x-leaving')).toHaveCount(0)
  await expectEditing(page, 'Add exercise', { expectScreen, expectSheet })
})

test('with reduced motion nothing in a list moves', async ({ page }) => {
  await watchMoves(page)
  const list = await chooseFromTwoUnused(page)
  await movesOf(page)

  await page.getByRole('button', { name: 'Delete Dip' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(list.getByRole('listitem')).toHaveCount(2)

  expect(await movesOf(page)).toEqual([])
  await expect(page.locator('x-leaving')).toHaveCount(0)
})
