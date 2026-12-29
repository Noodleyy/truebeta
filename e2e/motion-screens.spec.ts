import type { Page } from '@playwright/test'
import { expect, goOnWithoutInstalling, test } from './fixtures.ts'
import { isDesktop, mainNav } from './layout.ts'

// The movement between screens and tabs (docs/ui.md, "Motion"): that the right one starts, and how
// it ends. From 1024 px the right one is the browser's own fade (docs/testing.md).

interface Watched {
  /** One for each View Transition: its name, and its animations, such as "old(root) screen-to-right". */
  moves: { move: string | undefined; animations: string[] }[]
  /** Holds the next ones halfway. */
  hold: boolean
}

/** Records every View Transition of the page. Before the app loads, which takes its own reference. */
async function watchTransitions(page: Page) {
  await page.addInitScript(() => {
    const watched: Watched = { moves: [], hold: false }
    Object.assign(window, { watched })
    const start = Reflect.get(Document.prototype, 'startViewTransition') as
      Document['startViewTransition'] | undefined
    if (!start) return
    Document.prototype.startViewTransition = function (update) {
      const transition = start.call(this, update)
      const move = document.documentElement.dataset.move
      void transition.ready.then(() => {
        const animations = document.getAnimations().flatMap((animation) => {
          const effect = animation.effect as KeyframeEffect
          if (!effect.pseudoElement?.startsWith('::view-transition')) return []
          if (watched.hold) animation.pause()
          const name = (animation as CSSAnimation).animationName
          return [`${effect.pseudoElement.replace('::view-transition-', '')} ${name}`]
        })
        watched.moves.push({ move, animations })
      })
      return transition
    }
  })
}

const moves = (page: Page) =>
  page.evaluate(() => (window as unknown as { watched: Watched }).watched.moves)

/** The movement number `count`, when it has started. */
async function moveNumber(page: Page, count: number) {
  await expect.poll(async () => (await moves(page)).length).toBe(count)
  const last = (await moves(page)).at(-1)
  // So that the next navigation does not cut it short.
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        // The sheen on an empty Home never ends.
        .filter(({ effect }) => effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished),
    ),
  )
  return last
}

const heading = (page: Page, name: string) => page.getByRole('heading', { level: 1, name })
const newRoutine = (page: Page) => page.getByRole('link', { name: 'New routine' })
const tab = (page: Page, name: string) => mainNav(page).getByRole('link', { name })
const back = (page: Page) => page.getByRole('link', { name: 'Back' })

async function openHome(page: Page) {
  await page.goto('/')
  await goOnWithoutInstalling(page)
  await expect(heading(page, 'Home')).toBeVisible()
}

test(
  'a screen opens, goes back and a tab switches',
  { tag: '@smoke' },
  async ({ page, expectScreen }) => {
    // Many axe scans, each in light and dark.
    test.slow()
    const errors: Error[] = []
    page.on('pageerror', (error) => errors.push(error))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await openHome(page)

    await newRoutine(page).click()
    await expect(back(page)).toBeVisible()
    await back(page).click()
    await expectScreen('Home')
    await tab(page, 'History').click()

    await expectScreen('History')
    await expect(page).toHaveURL(/\/history$/)
    expect(errors).toEqual([])
  },
)

test('forward, back and the tabs each move their own way, and back keeps the place', async ({
  page,
}) => {
  const desktop = isDesktop(page)
  // So low that Home scrolls.
  await page.setViewportSize({ width: page.viewportSize()?.width ?? 0, height: 240 })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await watchTransitions(page)
  await openHome(page)

  async function expectMove(count: number, name: string, ours: string[]) {
    const last = await moveNumber(page, count)
    expect(last?.move).toBe(name)
    if (!desktop) expect(last?.animations).toEqual(expect.arrayContaining(ours))
    else {
      // Only the browser's fade: nothing of ours moves.
      expect(last?.animations.length).toBeGreaterThan(0)
      expect(last?.animations.filter((each) => /screen-|sideways-|tab-mark/.test(each))).toEqual([])
    }
  }

  // Home is as tall as it gets once it has read the database.
  await expect(newRoutine(page)).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  const place = await page.evaluate(() => window.scrollY)
  expect(place).toBeGreaterThan(0)
  // Not by a click that would scroll the link into view first.
  await newRoutine(page).dispatchEvent('click')
  await expectMove(1, 'forward', ['old(root) screen-to-under', 'new(root) screen-from-right'])
  expect(await page.evaluate(() => window.scrollY)).toBe(0)

  await back(page).click()
  await expectMove(2, 'back', ['old(root) screen-to-right', 'new(root) screen-from-under'])
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(place)

  await tab(page, 'History').click()
  await expectMove(3, 'to-right', ['old(root) sideways-out', 'new(root) sideways-in'])
  await expect(heading(page, 'History')).toBeVisible()

  await tab(page, 'Home').click()
  await expectMove(4, 'to-left', ['old(root) sideways-out', 'new(root) sideways-in'])

  await page.goBack()
  await expectMove(5, 'to-right', ['new(root) sideways-in'])
  await page.goForward()
  await expectMove(6, 'to-left', ['new(root) sideways-in'])
  await expect(heading(page, 'Home')).toBeVisible()

  // A navigation from code, not from a link.
  await page.getByRole('button', { name: 'Start empty session' }).click()
  await expectMove(7, 'forward', ['new(root) screen-from-right'])
})

test('a back gesture that the browser animates is not animated again', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await watchTransitions(page)
  await openHome(page)
  await newRoutine(page).click()
  await moveNumber(page, 1)

  // No Playwright browser has such a gesture: this is what Android's sends.
  await page.evaluate(() => {
    Object.defineProperty(PopStateEvent.prototype, 'hasUAVisualTransition', { get: () => true })
  })
  await page.goBack()

  await expect(heading(page, 'Home')).toBeVisible()
  expect(await moves(page)).toHaveLength(1)

  // The step after it is ours again.
  await tab(page, 'History').click()
  expect((await moveNumber(page, 2))?.move).toBe('to-right')
})

test('with reduced motion the screen just changes', async ({ page }) => {
  await watchTransitions(page)
  await openHome(page)

  await newRoutine(page).click()
  await back(page).click()
  await tab(page, 'History').click()

  await expect(heading(page, 'History')).toBeVisible()
  expect(await moves(page)).toEqual([])
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
})

test('a tap during a transition does not reach what lies underneath', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await watchTransitions(page)
  await openHome(page)
  const target = await tab(page, 'Progress').boundingBox()
  if (!target) throw new Error('no Progress link')
  const tap = () => page.mouse.click(target.x + target.width / 2, target.y + target.height / 2)

  await page.evaluate(() => void ((window as unknown as { watched: Watched }).watched.hold = true))
  await tab(page, 'History').click()
  await expect.poll(async () => (await moves(page)).length).toBe(1)
  await tap()
  // A navigation would be there at once: it needs no server.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)))
  await expect(page).toHaveURL(/\/history$/)

  await page.evaluate(() =>
    document
      .getAnimations()
      .filter(({ effect }) => effect?.getComputedTiming().endTime !== Infinity)
      .forEach((animation) => animation.finish()),
  )
  await expect
    .poll(() => page.evaluate(() => document.documentElement.dataset.move))
    .toBeUndefined()
  await tap()
  await expect(page).toHaveURL(/\/progress$/)
})

// Firefox on Android shows its scrollbar when a new screen makes the page taller, also without any
// scrolling. No Playwright browser draws that bar, so this looks at the colour it would have.
test('the scrollbar of a touch screen is not seen when a tab is tapped', async ({ page }) => {
  await openHome(page)
  const touch = await page.evaluate(() => matchMedia('(pointer: coarse)').matches)
  test.skip(!touch || isDesktop(page), 'only a touch screen has the bar that comes by itself')
  const colour = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).scrollbarColor)

  for (const name of ['History', 'Progress', 'Home']) {
    await tab(page, name).tap()

    // At once: it is only so for a moment.
    expect(await colour(), name).toBe('rgba(0, 0, 0, 0) rgba(0, 0, 0, 0)')
    await expect(heading(page, name)).toBeVisible()
    // It is back for the athlete's own scrolling.
    await expect.poll(colour, name).toBe('auto')
  }
})
