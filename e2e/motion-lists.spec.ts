import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { createExercise, dragWithMouse, expectEditing, isDesktop, openExercises } from './layout.ts'

/** What was animated, and how: the properties, and whether it was a copy on its way out. */
interface Move {
  leaving: boolean
  /** Whether it was in the list of Sets, or of a copy of it. */
  sets: boolean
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
        // A copy on its way out is around its list, not in it.
        sets: !!(
          this.closest('[aria-label="Sets"]') ?? this.querySelector(':scope > [aria-label="Sets"]')
        ),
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

// In the list to put in order, dnd-kit moves the rows of a drag, and the list helper those of the
// buttons. Never both.
test('a row is moved by a drag or by the list animation, not by both', async ({ page }) => {
  await watchMoves(page)
  await page.goto('/routines/new')
  for (const name of ['Dip', 'Plank']) {
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
    await createExercise(page)
  }
  const rows = page.getByRole('list', { name: 'Exercises' }).getByRole('listitem')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await movesOf(page)
  const translated = async () =>
    (await movesOf(page)).some((move) => move.properties.includes('translate'))

  await dragWithMouse(page, rows.last(), rows.first())
  await expect(rows).toHaveText([/Plank/, /Dip/])
  expect(await translated()).toBe(false)
  await expect(rows.first()).toHaveCSS('transform', 'none')

  await page.getByRole('button', { name: 'Move Plank', exact: true }).click()
  await page.getByRole('button', { name: 'Move down' }).click()
  await expect(rows).toHaveText([/Dip/, /Plank/])
  expect(await translated()).toBe(!isDesktop(page))
})

/** Counts the View Transitions, which is how a screen moves. */
async function watchTransitions(page: Page) {
  await page.addInitScript(() => {
    const transitions = { count: 0 }
    Object.assign(window, { transitions })
    const start = Reflect.get(Document.prototype, 'startViewTransition') as
      Document['startViewTransition'] | undefined
    if (!start) return
    Document.prototype.startViewTransition = function (update) {
      transitions.count += 1
      return start.call(this, update)
    }
  })
}

const transitionsOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { transitions: { count: number } }).transitions.count)

// From 1024 px the list of History stays beside the summary, so there a list and a message change
// with the screen. On a phone a screen brings its own list, which fills for the first time.
test('leaving a screen with a list gives one movement, that of the screen', async ({
  page,
  expectScreen,
}) => {
  await watchMoves(page)
  await watchTransitions(page)
  // Two Sessions, so that the list of History stays when one of them is deleted.
  await page.goto('/')
  for (let count = 0; count < 2; count++) {
    await page.getByRole('link', { name: 'Home' }).click()
    await page.getByRole('button', { name: 'Start empty session' }).click()
    await expect(page.getByRole('dialog', { name: 'Add exercise' })).toBeVisible()
    if (count === 0) {
      await page.getByRole('textbox', { name: 'New exercise' }).fill('Dip')
      await createExercise(page)
    } else await page.getByRole('button', { name: 'Dip', exact: true }).click()
    await page.getByRole('button', { name: 'Log set' }).click()
    // Its only Set, so this leads to the summary.
    await expect(page.getByRole('button', { name: 'Delete session' })).toBeVisible()
  }
  await page.getByRole('link', { name: 'History' }).click()
  const sessions = page.getByRole('list', { name: 'Sessions' }).getByRole('listitem')
  await expect(sessions).toHaveCount(2)
  await sessions.first().getByRole('link').click()
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await movesOf(page)

  /** The screen moved, and nothing in it moved by itself. */
  async function expectOnlyTheScreen(count: number) {
    await expect.poll(() => transitionsOf(page)).toBe(count)
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.move)).toBeFalsy()
    expect(await movesOf(page)).toEqual([])
    await expect(page.locator('x-leaving')).toHaveCount(0)
  }

  // Back to the list, which then also has the Undo message.
  await page.getByRole('button', { name: 'Delete session' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'History' })).toBeVisible()
  await expect(sessions).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Undo' })).toBeVisible()
  await expectOnlyTheScreen(1)

  // And away from both.
  await page.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible()
  await expectOnlyTheScreen(2)
  await expectScreen('Home')
})

const movesOfSets = async (page: Page) => (await movesOf(page)).filter((move) => move.sets)

/** An empty Session on "Dip", with its one Set. */
async function startWithDip(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start empty session' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Dip')
  await createExercise(page)
  await expect(page.getByRole('heading', { name: 'Dip' })).toBeVisible()
}

const sets = (page: Page) =>
  page.getByRole('group', { name: 'Sets' }).getByRole('button', { name: /^Set / })

test('adding a Set animates its list, and logging one does not move the Sets twice', async ({
  page,
}) => {
  await watchMoves(page)
  await watchTransitions(page)
  await startWithDip(page)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  const full = !isDesktop(page)
  await movesOf(page)

  await page.getByRole('button', { name: 'Add set' }).click()
  await expect(sets(page)).toHaveCount(2)
  const added = (await movesOfSets(page)).flatMap((move) => move.properties)
  expect(added).toContain('opacity')
  expect(added.includes('scale')).toBe(full)

  // The View Transition of the logging screen moves them, and the list helper does not.
  const before = await transitionsOf(page)
  await page.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByRole('button', { name: /^Set \d, \d+ reps$/ })).toBeVisible()
  await expect(page.locator('html')).not.toHaveAttribute('data-move', /./)
  expect(await transitionsOf(page)).toBe(before + 1)
  expect(await movesOfSets(page)).toEqual([])
})

test('the Sets of another Exercise are another list, not a change of this one', async ({
  page,
}) => {
  await watchMoves(page)
  await startWithDip(page)
  await page.getByRole('button', { name: 'Add set' }).click()
  await expect(sets(page)).toHaveCount(2)
  await openExercises(page)
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Row')
  await createExercise(page)
  await expect(sets(page)).toHaveCount(1)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await movesOf(page)

  // From 1 Set to 2, and back.
  for (const [name, count] of [
    ['Dip', 2],
    ['Row', 1],
  ] as const) {
    await openExercises(page)
    await page
      .getByRole('list', { name: 'In this session' })
      .getByRole('button', { name: new RegExp(`^${name}`) })
      .click()
    await expect(page.getByRole('heading', { name })).toBeVisible()
    await expect(sets(page)).toHaveCount(count)
    expect(await movesOfSets(page)).toEqual([])
    await expect(page.locator('x-leaving')).toHaveCount(0)
  }
})
