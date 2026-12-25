import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { createExercise } from './layout.ts'

const radius = (locator: Locator) =>
  locator.evaluate((element) => getComputedStyle(element).borderRadius)

async function makeRoutine(page: Page, name: string) {
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill(`${name} exercise`)
  await createExercise(page)
  await page.getByRole('button', { name: 'Save routine' }).click()
  await expect(page.getByRole('button', { name: `Start ${name}` })).toBeVisible()
}

test('each Routine, Session and Exercise is a card of its own, shaped by its place', async ({
  page,
  expectScreen,
}) => {
  // Many axe scans, each in light and dark and in both Palettes: too slow for the default timeout.
  test.slow()
  await makeRoutine(page, 'Pull')
  await makeRoutine(page, 'Push')
  for (const name of ['Pull', 'Push']) {
    await page.goto('/')
    await page.getByRole('button', { name: `Start ${name}` }).click()
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: 'Set 1, 5 reps' })).toBeVisible()
  }

  for (const [path, title, list] of [
    ['/', 'Home', 'Routines'],
    ['/history', 'History', 'Sessions'],
    ['/progress', 'Progress', 'Exercises'],
  ] as const) {
    await page.goto(path)
    await expectScreen(title)
    const cards = page.getByRole('list', { name: list }).getByRole('listitem')
    await expect(cards).toHaveCount(2)
    const [first, second] = [cards.first(), cards.last()]
    const firstShape = await radius(first)
    // Four corners of its own, not the same as its neighbour.
    expect(firstShape).not.toBe(await radius(second))
    const [above, below] = [(await first.boundingBox())!, (await second.boundingBox())!]
    expect(below.y - above.y - above.height).toBeCloseTo(12, 0)
    // The focus outline of the row follows the card.
    expect(await radius(first.getByRole('link'))).toBe(firstShape)

    await page.reload()
    await expectScreen(title)
    expect(await radius(first)).toBe(firstShape)
  }
})

test('a shape stays the same while it is used', async ({ page, expectScreen }) => {
  await makeRoutine(page, 'Pull')
  await page.getByRole('button', { name: 'Start Pull' }).click()
  const logSet = page.getByRole('button', { name: 'Log set' })
  const shape = await radius(logSet)

  await logSet.click()
  await page.getByRole('button', { name: 'Set 1, 5 reps' }).click()
  // A second button now stands beside it.
  await expect(page.getByRole('button', { name: 'Take back set 1' })).toBeVisible()
  expect(await radius(logSet)).toBe(shape)

  const addSet = page.getByRole('button', { name: 'Add set' })
  const addShape = await radius(addSet)
  const sets = page.getByRole('group', { name: 'Sets' }).getByRole('button', { name: /^Set / })
  const count = await sets.count()
  await addSet.click()
  await expect(sets).toHaveCount(count + 1)
  expect(await radius(addSet)).toBe(addShape)
  await expectScreen('Pull exercise')
})

// Only in Chromium (docs/testing.md).
test(
  'the font comes from the app itself and works offline',
  { tag: '@offline' },
  async ({ page, context, expectScreen }) => {
    await page.goto('/settings')
    await expect(page.getByText('Works offline')).toBeVisible()
    await context.setOffline(true)
    await page.reload()
    await expectScreen('Settings')

    // Latin and latin-ext: Exercise names are typed freely.
    const loaded = await page.evaluate(async () => {
      const faces = await document.fonts.load('700 1rem "Nunito Variable"', 'a\u0142')
      return faces.map((face) => face.status)
    })

    expect(loaded).toEqual(['loaded', 'loaded'])
    await expect(page.locator('body')).toHaveCSS('font-family', /^"Nunito Variable"/)
  },
)
