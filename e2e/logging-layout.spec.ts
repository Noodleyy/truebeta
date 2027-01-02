import type { Locator, Page } from '@playwright/test'
import { expect, goOnWithoutInstalling, test } from './fixtures.ts'
import { closeLadder, createExercise, finishPrescription, openLadder } from './layout.ts'

// Lower than the logging screen needs, as in split screen. A test of another size sets its own.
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

  // While not resting the compact form fits 560 px, so it takes less to make the page scroll.
  await page.setViewportSize({ width: 412, height: 480 })
  await expectFreeAllTheWay(page)
  await page.getByRole('heading', { name: 'Pull-up' }).click()
  await expectFocusInView(page, 'Tab')

  // Enter in the number still logs the Set, and the rest starts.
  await page.getByRole('textbox', { name: 'Reps' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Set 1, 5 reps' })).toBeVisible()
  await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeVisible()
  await page.setViewportSize({ width: 412, height: 560 })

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

/** A Routine of one Exercise with a rest of 15 to 30 seconds, started. */
async function startResting(page: Page, measure: 'Reps' | 'Seconds') {
  await page.goto('/routines/new')
  await goOnWithoutInstalling(page)
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  if (measure === 'Seconds')
    await page.getByRole('radio', { name: 'Seconds' }).check({ force: true })
  await createExercise(page)
  await page.getByRole('button', { name: /^Pull-up/ }).click()
  await page.getByRole('button', { name: 'Increase rest from' }).click()
  await page.getByRole('button', { name: 'Increase rest to' }).click()
  await page.getByRole('button', { name: 'Increase rest to' }).click()
  await finishPrescription(page)
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Pull day' }).click()
}

/** The buttons and links that a tap would not reach, and by how much the page scrolls. */
const outOfReach = (page: Page) =>
  page.evaluate(() => ({
    scrolls: document.documentElement.scrollHeight - innerHeight,
    buttons: [...document.querySelectorAll('main button, main a, [data-tab-bar] a')]
      .filter((element) => element.checkVisibility({ checkVisibilityCSS: true }))
      .filter((element) => {
        const { top, bottom, left, width, height } = element.getBoundingClientRect()
        const hit = document.elementFromPoint(left + width / 2, top + height / 2)
        return top < 0 || bottom > innerHeight || !element.contains(hit)
      })
      .map((element) => element.getAttribute('aria-label') ?? element.textContent),
  }))

/** Adds an Exercise with a rest and a Progression step, so that all buttons of logging show. */
async function addExercise(page: Page, name: string, measure: 'Reps' | 'Seconds') {
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
  // The radio itself is drawn over by its label.
  await page.getByRole('radio', { name: measure }).check({ force: true })
  await createExercise(page)
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click()
  await page.getByRole('button', { name: 'Increase rest from' }).click()
  await openLadder(page)
  await page.getByRole('textbox', { name: 'New step' }).fill('Tuck')
  await page.getByRole('button', { name: 'Add step' }).click()
  await expect(page.getByRole('listitem', { name: 'Tuck' })).toBeVisible()
  await closeLadder(page)
  await finishPrescription(page)
}

test.describe('on a short phone 360 px wide', () => {
  test.use({ viewport: { width: 360, height: 640 } })

  test('the longest tempo in words fits, also while resting', async ({ page, expectScreen }) => {
    await page.goto('/routines/new')
    await goOnWithoutInstalling(page)
    await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
    await createExercise(page)
    await page.getByRole('button', { name: /^Pull-up/ }).click()
    await page.getByRole('button', { name: 'Increase rest from' }).click()
    await page.getByRole('textbox', { name: 'Tempo' }).fill('5555')
    await finishPrescription(page)
    await page.getByRole('button', { name: 'Save routine' }).click()
    // An earlier Session, so that there is a "Last time" too.
    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await logButton(page).click()
    await expect(page.getByRole('button', { name: 'Set 1, 5 reps' })).toBeVisible()
    await page.getByRole('button', { name: 'Skip rest' }).click()
    await page.goto('/')
    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await expectScreen('Pull-up')
    await expect(page.getByText('Last time: 5 reps')).toBeVisible()

    const words = page.getByText(/5 s down, 5 s hold, 5 s up, 5 s hold at the top$/)
    await expect(words).toBeInViewport({ ratio: 1 })
    expect(await outOfReach(page)).toEqual({ scrolls: 0, buttons: [] })
    await logButton(page).click()
    await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeVisible()
    await expect(words).toBeInViewport({ ratio: 1 })
    expect(await outOfReach(page)).toEqual({ scrolls: 0, buttons: [] })
    expect(await free(logButton(page))).toBe(true)
  })
})

/** Whether the button stands beside the number, not below it. */
const besideNumber = async (page: Page, number: string) => {
  const field = (await page.getByRole('textbox', { name: number }).boundingBox())!
  const button = (await page.getByRole('button', { name: 'Start hold timer' }).boundingBox())!
  return button.x >= field.x + field.width && button.y < field.y + field.height
}

const box = async (locator: Locator) => (await locator.boundingBox())!

test.describe('on a short phone', () => {
  test.use({ viewport: { width: 412, height: 640 } })

  for (const measure of ['Reps', 'Seconds'] as const) {
    test(`everything is in view while resting, with ${measure}`, async ({ page, expectScreen }) => {
      await startResting(page, measure)
      // The clock of the app only stands still where it is put.
      const start = Date.now()
      const at = (seconds: number) => page.clock.setFixedTime(start + seconds * 1000)
      await at(0)
      await logButton(page).click()

      const timer = page.getByRole('timer', { name: 'Rest timer' })
      const skip = page.getByRole('button', { name: /^(Skip rest|Close rest timer)$/ })
      const places: { x: number; y: number; width: number; height: number }[] = []
      // Also on a narrower phone, where the words of the button have less room.
      const narrowPlaces: typeof places = []
      for (const [seconds, words] of [
        [0, 'min 0:15'],
        [15, 'You can go'],
        [30, 'Rest done'],
      ] as const) {
        await at(seconds)
        await expect(timer).toContainText(words)
        await expectScreen('Pull-up')
        expect(await outOfReach(page), words).toEqual({ scrolls: 0, buttons: [] })
        expect(await free(logButton(page)), words).toBe(true)
        places.push(await box(skip))
        await page.setViewportSize({ width: 320, height: 640 })
        narrowPlaces.push(await box(skip))
        await page.setViewportSize({ width: 412, height: 640 })

        // One row: the words, the ring and the button, from left to right.
        const ring = await box(page.locator('[data-log="ring"] .rest-ring'))
        const row = await box(page.locator('[data-log="ring"]'))
        const text = await box(timer.getByText(words))
        expect(text.x + text.width).toBeLessThanOrEqual(ring.x)
        expect(places.at(-1)!.x).toBeGreaterThanOrEqual(ring.x + ring.width)
        expect(ring.height).toBeGreaterThanOrEqual(112)
        expect(ring.height).toBeLessThanOrEqual(192)
        expect(ring.width).toBeLessThanOrEqual(row.width * 0.46 + 1)
      }
      expect(places[1]).toEqual(places[0])
      expect(places[2]).toEqual(places[0])
      expect(narrowPlaces[1]).toEqual(narrowPlaces[0])
      expect(narrowPlaces[2]).toEqual(narrowPlaces[0])
      await expect(skip).toHaveText('Close')
    })
  }

  test('every button is in view while not resting', async ({ page, expectScreen }) => {
    // Two Exercises with a ladder, and two Sessions.
    test.slow()

    await page.goto('/routines/new')
    await goOnWithoutInstalling(page)
    await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
    await addExercise(page, 'Pull-up', 'Reps')
    await addExercise(page, 'Front lever', 'Seconds')
    await page.getByRole('button', { name: 'Save routine' }).click()

    // An earlier Session, so that there is a "Last time" too.
    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: 'Set 1, 5 reps' })).toBeVisible()
    await page.getByRole('button', { name: 'All exercises' }).click()
    await page.getByRole('button', { name: /^Front lever/ }).click()
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: 'Set 1, 10 seconds' })).toBeVisible()
    await page.getByRole('button', { name: 'Skip rest' }).click()
    await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeHidden()
    await page.goto('/')
    await page.getByRole('button', { name: 'Start Pull day' }).click()

    await expectScreen('Pull-up')
    await expect(page.getByText('Last time: 5 reps')).toBeVisible()
    expect(await outOfReach(page)).toEqual({ scrolls: 0, buttons: [] })
    expect(await free(logButton(page))).toBe(true)

    await page.getByRole('button', { name: 'All exercises' }).click()
    await page.getByRole('button', { name: /^Front lever/ }).click()
    await expectScreen('Front lever')
    await expect(page.getByText('Last time: 10 s')).toBeVisible()
    expect(await outOfReach(page)).toEqual({ scrolls: 0, buttons: [] })
    expect(await free(logButton(page))).toBe(true)
    expect(await besideNumber(page, 'Seconds')).toBe(true)

    const start = page.getByRole('button', { name: 'Start hold timer' })
    await start.click()
    const timer = page.getByRole('dialog', { name: 'Hold timer' })
    await expect(timer).toContainText('Get ready')
    await page.keyboard.press('Escape')
    await expect(timer).toBeHidden()
    await expect(start).toBeFocused()

    // On a narrow phone the number gives way, and the button stays beside it.
    await page.setViewportSize({ width: 320, height: 640 })
    expect(await besideNumber(page, 'Seconds')).toBe(true)
    await page.setViewportSize({ width: 412, height: 640 })

    // Larger text: the number keeps its room, and the page may scroll.
    await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
    const field = page.getByRole('textbox', { name: 'Seconds' })
    expect(await field.evaluate((input) => input.scrollWidth <= input.clientWidth)).toBe(true)
    await expectFreeAllTheWay(page)
    await page.evaluate(() => (document.documentElement.style.fontSize = ''))

    // On a taller phone the button stands below the number, as before.
    await page.setViewportSize({ width: 412, height: 800 })
    // The button is made anew below the number.
    await expect(async () => expect(await besideNumber(page, 'Seconds')).toBe(false)).toPass()
  })
})
