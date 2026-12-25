import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

const look = (page: Page) =>
  page.evaluate(() => ({
    background: getComputedStyle(document.body).backgroundColor,
    // What the browser draws its own form controls in.
    scheme: getComputedStyle(document.documentElement).colorScheme,
  }))

// `bg` of each (docs/colours.md).
const pastelDark = { background: 'rgb(6, 7, 11)', scheme: 'dark' }
const pastelLight = { background: 'rgb(221, 223, 232)', scheme: 'light' }

test('a choice shows at once and is there the next time, whatever the phone says', async ({
  page,
  expectScreen,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/settings')
  await page.getByRole('radio', { name: 'Pastel' }).check()
  await page.getByRole('radio', { name: 'Dark' }).check()

  expect(await look(page)).toEqual(pastelDark)
  await expectScreen('Settings')

  await page.reload()
  await expectScreen('Settings')
  expect(await look(page)).toEqual(pastelDark)

  await page.emulateMedia({ colorScheme: 'dark' })
  await page.getByRole('radio', { name: 'Light' }).check()
  expect(await look(page)).toEqual(pastelLight)
})

test('System follows the phone', async ({ page, expectScreen }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/settings')
  await expectScreen('Settings')
  await page.getByRole('radio', { name: 'Pastel' }).check()
  expect((await look(page)).background).toBe(pastelLight.background)

  await page.emulateMedia({ colorScheme: 'dark' })
  expect((await look(page)).background).toBe(pastelDark.background)
})

test('the chosen colours are there before the app itself runs', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.addInitScript(() => {
    localStorage.setItem('palette', 'pastel')
    localStorage.setItem('mode', 'dark')
  })
  // Without the app's own code, only what index.html loads before it can have set them.
  await page.route('**/assets/*.js', (route) => route.abort())

  await page.goto('/')

  await expect(page.getByRole('heading')).toHaveCount(0)
  expect(await look(page)).toEqual(pastelDark)
  // `surface`, for the bar around the app in a browser tab, whichever tag the browser picks.
  for (const meta of await page.locator('meta[name="theme-color"]').all()) {
    await expect(meta).toHaveAttribute('content', '#12131b')
  }
})
