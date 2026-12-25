import { devices, type Locator, type Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { mainNav } from './layout.ts'

// What only a browser can tell about the desktop layout: it is CSS. Firefox desktop runs it.

const box = async (locator: Locator) => (await locator.boundingBox())!
const css = (locator: Locator, property: string) =>
  locator.evaluate((element, name) => getComputedStyle(element).getPropertyValue(name), property)

/** A Routine of one Exercise with a rest, and a Session of it on screen. */
async function startSession(page: Page) {
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await page.getByRole('button', { name: 'Create exercise' }).click()
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Pull-up' })).toBeVisible()
}

test('the sidebar and the content are one centred block of at most 82rem', async ({
  page,
  expectScreen,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 })
  await page.goto('/history')
  await expectScreen('History')

  const sidebar = await box(mainNav(page))
  const content = await box(page.getByRole('main'))
  // 82rem with its margin of 1.25rem on each side, in the middle of the window.
  expect(sidebar).toMatchObject({ x: (1600 - 1312) / 2 + 20, y: 20, width: 224 })
  expect(content.x + content.width).toBe((1600 + 1312) / 2 - 20)
  expect(content.x).toBe(sidebar.x + sidebar.width + 20)
  // A single column in it is at most 42rem, centred.
  const column = await box(page.locator('main header'))
  expect(column.width).toBe(672)
  expect(column.x - content.x).toBe((content.width - 672) / 2)
})

test('the sidebar stays in view while the page scrolls', async ({ page, expectScreen }) => {
  await page.setViewportSize({ width: 1100, height: 450 })
  await page.goto('/settings')
  await expectScreen('Settings')

  await page.mouse.wheel(0, 5000)

  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100)
  await expect.poll(async () => (await box(mainNav(page))).y).toBe(20)
})

test('forced colours, which drop the fill, leave the current place underlined', async ({
  page,
  expectScreen,
}) => {
  await page.goto('/history')
  await expectScreen('History')
  await page.emulateMedia({ forcedColors: 'active' })

  const item = (name: string) => mainNav(page).getByRole('link', { name })
  await expect(item('History')).toHaveCSS('text-decoration-line', 'underline')
  await expect(item('Home')).toHaveCSS('text-decoration-line', 'none')
})

test('the skip link shows with the focus, and Tab goes sidebar, header, content', async ({
  page,
  expectScreen,
}) => {
  await page.goto('/settings')
  await expectScreen('Settings')
  const skip = page.getByRole('link', { name: 'Skip to content' })
  expect((await box(skip)).width).toBeLessThan(2)

  await page.keyboard.press('Tab')
  await expect(skip).toBeFocused()
  expect((await box(skip)).width).toBeGreaterThan(100)

  for (const name of ['Home', 'History', 'Progress', 'Settings', 'Back']) {
    await page.keyboard.press('Tab')
    await expect(page.getByRole('link', { name, exact: true })).toBeFocused()
  }

  await skip.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('main')).toBeFocused()
  await expect(page).toHaveURL(/\/settings$/)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Back' })).toBeFocused()
})

test('the back button shows its word', async ({ page, expectScreen }) => {
  await page.goto('/settings')
  await expectScreen('Settings')

  const back = page.getByRole('link', { name: 'Back' })
  await expect(back.getByText('Back')).toBeVisible()
  expect((await box(back)).width).toBeGreaterThan(80)
})

test('a sheet is a dialog in the middle of the window that scrolls inside', async ({
  page,
  expectSheet,
}) => {
  await page.setViewportSize({ width: 1280, height: 500 })
  await page.goto('/routines/new')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await page.getByRole('button', { name: 'Create exercise' }).click()
  const row = page.getByRole('button', { name: /^Pull-up/ })
  await row.click()
  await expectSheet('Pull-up')

  const dialog = page.getByRole('dialog', { name: 'Pull-up' })
  const { x, y, width, height } = await box(dialog)
  expect(width).toBe(512)
  expect(x).toBe((1280 - 512) / 2)
  expect(y).toBe((500 - height) / 2)
  // The hold shape on all corners, the lower ones too.
  for (const corner of ['top-left', 'top-right', 'bottom-right', 'bottom-left']) {
    expect(await css(dialog, `border-${corner}-radius`)).not.toBe('0px')
  }
  // Taller than the window, so it scrolls inside.
  expect(await dialog.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)

  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(row).toBeFocused()
})

test('a message with Undo floats at the bottom, clear of what is below it', async ({
  page,
  expectScreen,
}) => {
  await startSession(page)
  await page.getByRole('button', { name: 'Log set' }).click()
  await page.getByRole('button', { name: /^Set 1, 5/ }).click()
  await page.getByRole('button', { name: 'Take back set 1' }).click()
  await expectScreen('Pull-up')

  const undo = page.getByRole('button', { name: 'Undo' })
  const message = page.getByRole('status').filter({ hasText: 'taken back' }).locator('..')
  await expect(message).toHaveCSS('position', 'fixed')
  const { x, y, width, height } = await box(message)
  expect(Math.round(x + width / 2)).toBe(640)
  expect(Math.round(y + height)).toBe(720 - 20)
  // Inverted: the colour of the text behind, the colour of the surface for its words.
  expect(await css(message, 'background-color')).toBe(await css(page.locator('body'), 'color'))
  expect(await css(message, 'color')).toBe(await css(page.getByRole('main'), 'background-color'))
  await expect(undo).toBeFocused()

  // It covers nothing that has to be reached: the check button still takes a click.
  await page.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByRole('button', { name: /^Set 1, 5/ })).toBeVisible()
})

test('a dialog ends above the message that it shows', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 450 })
  await page.goto('/routines/new')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  for (const name of ['Pull-up', 'Dip']) {
    await page.getByRole('textbox', { name: 'New exercise' }).fill(name)
    await page.getByRole('button', { name: 'Create exercise' }).click()
    await page.getByRole('button', { name: 'Add exercise' }).click()
  }
  await page.getByRole('button', { name: 'Archive Dip' }).click()

  const dialog = await box(page.getByRole('dialog'))
  const message = await box(page.getByRole('button', { name: 'Undo' }).locator('..'))
  expect(dialog.y + dialog.height).toBeLessThanOrEqual(message.y)
})

test.describe('on an iOS device', () => {
  test.use({ userAgent: devices['iPad Pro 11 landscape'].userAgent, hasTouch: true })

  test('the install screen of a first visit stays the phone column', async ({
    page,
    expectScreen,
  }) => {
    // An iPad says it is one by its touch points, which Firefox does not emulate.
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 })
    })
    await page.goto('/')
    await expectScreen('Install the app')

    await expect(mainNav(page)).toBeHidden()
    expect(await box(page.locator('#root > div'))).toMatchObject({ x: 416, width: 448 })
  })
})
