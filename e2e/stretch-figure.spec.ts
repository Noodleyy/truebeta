// The moving figure in the explanation of a stretch. How it looks is not tested: only whether it is
// drawn, whether it moves, and that it gives back what it took.
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { logStretch } from './stretchBackup.ts'

/** What the page did to draw: counted by the test, as the picture itself is not looked at. */
interface Counted {
  drawn: number
  contexts: WebGL2RenderingContext[]
}
declare global {
  interface Window {
    figure: Counted
  }
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const figure: Counted = { drawn: 0, contexts: [] }
    window.figure = figure
    const context = Reflect.get<HTMLCanvasElement, 'getContext'>(
      HTMLCanvasElement.prototype,
      'getContext',
    )
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args) {
      const made = context.apply(this, args)
      if (made instanceof WebGL2RenderingContext && !figure.contexts.includes(made))
        figure.contexts.push(made)
      return made
    } as typeof context
    const clear = Reflect.get<WebGL2RenderingContext, 'clear'>(
      WebGL2RenderingContext.prototype,
      'clear',
    )
    WebGL2RenderingContext.prototype.clear = function (...args) {
      figure.drawn++
      clear.apply(this, args)
    }
  })
})

const drawn = (page: Page) => page.evaluate(() => window.figure.drawn)
const pictureOf = (page: Page) => page.getByRole('dialog').getByRole('img', { name: /^A figure/ })

/**
 * Waits until more is drawn: the figure moves, or was asked to. What asks for it is given along, as a
 * single picture can be drawn before a count that is taken afterwards.
 */
async function draws(page: Page, asking?: () => Promise<void>) {
  const before = await drawn(page)
  await asking?.()
  await expect.poll(() => drawn(page)).toBeGreaterThan(before)
}
/** Headless Firefox and WebKit have no WebGL in CI, so there the app rightly shows the text alone. */
const needsWebGL = (browserName: string) => {
  test.skip(browserName !== 'chromium', 'only Chromium can draw the figure in a headless browser')
  // CI has no graphics card: there every picture is drawn by the processor, which takes far longer.
  test.slow()
}
/** Waits until a while goes by in which nothing is drawn. */
async function standsStill(page: Page) {
  await expect
    .poll(
      async () => {
        const before = await drawn(page)
        await page.waitForTimeout(400)
        return (await drawn(page)) - before
      },
      { timeout: 15_000 },
    )
    .toBe(0)
}

async function openExplanation(page: Page) {
  const before = await drawn(page)
  await page.getByRole('button', { name: 'How to do Pancake good morning' }).click()
  await expect(pictureOf(page).locator('canvas')).toBeAttached()
  await expect.poll(() => drawn(page)).toBeGreaterThan(before)
}

test('the figure moves, goes to a step and plays on', async ({
  page,
  browserName,
  expectSheet,
}) => {
  needsWebGL(browserName)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await logStretch(page, 'pancake-good-morning')
  await openExplanation(page)
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('Works (purple):')).toBeVisible()
  await draws(page)
  await expectSheet('Pancake good morning')

  const third = sheet.getByRole('button', { name: /^Show step 3/ })
  await third.click()
  await expect(third).toHaveAttribute('aria-pressed', 'true')
  await expect(sheet.getByRole('button', { name: 'Play' })).toBeVisible()
  await standsStill(page)
  await expectSheet('Pancake good morning')

  await sheet.getByRole('button', { name: 'Play' }).click()
  await expect(sheet.getByRole('button', { name: 'Pause' })).toBeVisible()
  await draws(page)
  await draws(page)
})

test('the figure goes to the goal, and turns by a button and by dragging', async ({
  page,
  browserName,
}) => {
  needsWebGL(browserName)
  await logStretch(page, 'pancake-good-morning')
  await openExplanation(page)
  const sheet = page.getByRole('dialog')
  await standsStill(page)

  await draws(page, () => sheet.getByRole('button', { name: 'The goal: a flat back' }).click())
  await standsStill(page)

  await draws(page, () => sheet.getByRole('button', { name: 'Turn the figure' }).click())
  await standsStill(page)

  const box = (await pictureOf(page).boundingBox())!
  const before = await drawn(page)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 80, box.y + box.height / 3, { steps: 4 })
  await page.mouse.up()
  await expect.poll(() => drawn(page)).toBeGreaterThan(before)
  await standsStill(page)
})

test('with reduced motion it stands still until Play', async ({
  page,
  browserName,
  expectSheet,
}) => {
  needsWebGL(browserName)
  await logStretch(page, 'pancake-good-morning')
  await openExplanation(page)
  const sheet = page.getByRole('dialog')
  await expect(sheet.getByRole('button', { name: /^Show step 1/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await standsStill(page)
  await expectSheet('Pancake good morning')
  // The sheet of the desktop layout, whatever the size of this project's window.
  const size = page.viewportSize()!
  await page.setViewportSize({ width: 1280, height: 800 })
  await expectSheet('Pancake good morning')
  await page.setViewportSize(size)
  await standsStill(page)

  await draws(page, () => sheet.getByRole('button', { name: /^Show step 2/ }).click())
  await standsStill(page)

  await sheet.getByRole('button', { name: 'Play' }).click()
  await draws(page)
  await draws(page)
})

test('closing the sheet gives back what the figure took, every time', async ({
  page,
  browserName,
}) => {
  needsWebGL(browserName)
  await logStretch(page, 'pancake-good-morning')
  const times = 20
  for (let time = 0; time < times; time++) {
    await openExplanation(page)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toBeHidden()
  }
  expect(
    await page.evaluate(() => window.figure.contexts.map((each) => each.isContextLost())),
  ).toEqual(Array<boolean>(times).fill(true))
})

test('a device that cannot draw it shows the text alone', async ({ page, expectSheet }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  await logStretch(page, 'pancake-good-morning')
  await page.getByRole('button', { name: 'How to do Pancake good morning' }).click()

  const sheet = page.getByRole('dialog')
  await expect(sheet.getByText('Stretches:')).toBeVisible()
  await expect(sheet.getByRole('button', { name: 'Play' })).toBeHidden()
  await expect(sheet.getByRole('img')).toBeHidden()
  await expectSheet('Pancake good morning')
  expect(errors).toEqual([])
})

test('the figure works offline', { tag: '@offline' }, async ({ page, context, browserName }) => {
  needsWebGL(browserName)
  await page.goto('/settings')
  await expect(page.getByText('Works offline')).toBeVisible()
  await context.setOffline(true)
  await logStretch(page, 'pancake-good-morning')
  await openExplanation(page)
})

test('the licence texts are in the build as plain text', async ({ request }) => {
  const response = await request.get('/licences.txt')
  expect(response.headers()['content-type']).toContain('text/plain')
  expect(await response.text()).toContain('three.js authors')
})
