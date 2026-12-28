import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { clicksCountAgain, closeLadder, createExercise, editingPart, openLadder } from './layout.ts'

// Reordering by touch, with real touch events. Only Chromium can be given them.
test.skip(({ browserName, hasTouch }) => browserName !== 'chromium' || !hasTouch)

type Point = { x: number; y: number }

/** A finger that goes down at `from`, moves in steps to `to`, waits there, and lifts. */
async function swipe(page: Page, from: Point, to: Point, hold?: () => Promise<void>) {
  const session = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', point?: Point) =>
    session.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
  await touch('touchStart', from)
  for (let step = 1; step <= 10; step++) {
    await touch('touchMove', {
      x: from.x + ((to.x - from.x) * step) / 10,
      y: from.y + ((to.y - from.y) * step) / 10,
    })
  }
  await hold?.()
  // The finger rests before it lifts. Without that, Chromium takes it for a flick, and swallows the
  // next tap as the one that stops the flick.
  await page.waitForTimeout(200)
  await touch('touchMove', to)
  await touch('touchEnd')
  await session.detach()
  await clicksCountAgain(page)
}

const centre = async (locator: Locator) => {
  const { x, y, width, height } = (await locator.boundingBox())!
  return { x: x + width / 2, y: y + height / 2 }
}

async function addExercise(page: Page, name: string) {
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
  await createExercise(page)
}

const list = (page: Page, name: 'Exercises' | 'Steps') => page.getByRole('list', { name })
const rows = (page: Page, name: 'Exercises' | 'Steps') => list(page, name).getByRole('listitem')
const handle = (page: Page, name: string) =>
  page.getByRole('button', { name: `Move ${name}`, exact: true })

test('a Routine and its Progression steps are put in order by touch', async ({
  page,
  expectScreen,
}) => {
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  for (const name of ['Row', 'Curl', 'Hang']) await addExercise(page, name)

  await swipe(page, await centre(handle(page, 'Hang')), await centre(handle(page, 'Row')))
  await expect(rows(page, 'Exercises')).toHaveText([/Hang/, /Row/, /Curl/])
  // The drag did not open the buttons.
  await expect(page.getByRole('button', { name: 'Move up' })).toHaveCount(0)

  // A tap on the handle does, and a tap on the row still opens it.
  await handle(page, 'Hang').tap()
  await expect(page.getByRole('button', { name: 'Move down' })).toBeVisible()
  await expectScreen('New routine')
  await handle(page, 'Hang').tap()
  await page.getByRole('button', { name: /^Curl/ }).tap()
  await expect(editingPart(page, 'Curl')).toBeVisible()

  await openLadder(page)
  for (const name of ['Tuck', 'Straddle', 'Full']) {
    await page.getByRole('textbox', { name: 'New step' }).fill(name)
    await page.getByRole('button', { name: 'Add step' }).click()
    await expect(page.getByRole('listitem', { name })).toBeVisible()
  }
  await swipe(page, await centre(handle(page, 'Full')), await centre(handle(page, 'Tuck')))
  await expect(rows(page, 'Steps')).toHaveText(['Full', 'Tuck', 'Straddle'])
  await closeLadder(page)
  await page.getByRole('button', { name: 'Done' }).tap()

  await page.getByRole('button', { name: 'Save routine' }).tap()
  await expectScreen('Home')
  await page.reload()
  await page.getByRole('link', { name: 'Pull day', exact: true }).tap()
  await expect(rows(page, 'Exercises')).toHaveText([/Hang/, /Row/, /Curl/])
  await page.getByRole('button', { name: /^Curl/ }).tap()
  await openLadder(page)
  await expect(rows(page, 'Steps')).toHaveText(['Full', 'Tuck', 'Straddle'])
})

test('a swipe beside the handle scrolls, and a drag to the edge scrolls a long list', async ({
  page,
}) => {
  await page.goto('/routines/new')
  const names = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight']
  for (const name of names) await addExercise(page, name)
  await page.setViewportSize({ width: 412, height: 500 })
  await page.evaluate(() => window.scrollTo(0, 0))
  const order = names.map((name) => new RegExp(`^${name}`))

  const scrolled = () => page.evaluate(() => window.scrollY)
  const start = await centre(page.getByRole('button', { name: /^Two/ }))
  await swipe(page, start, { x: start.x, y: start.y - 120 })
  await expect.poll(scrolled).toBeGreaterThan(0)
  await expect(rows(page, 'Exercises')).toHaveText(order)

  await page.evaluate(() => window.scrollTo(0, 0))
  const from = await centre(handle(page, 'One'))
  // Held at the lower edge until the end of the list has come into view.
  await swipe(page, from, { x: from.x, y: 495 }, () =>
    expect(page.getByRole('listitem', { name: 'Eight' })).toBeInViewport({ ratio: 1 }),
  )
  await expect.poll(scrolled).toBeGreaterThan(100)
  await expect(rows(page, 'Exercises').first()).toHaveText(/^Two/)
})
