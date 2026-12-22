import { securityHeaders } from '../security-headers.ts'
import { expect, test } from './fixtures.ts'

test(
  'the three tabs open their screens, and a reload keeps the screen',
  { tag: '@smoke' },
  async ({ page, expectScreen, hasTouch }) => {
    await page.goto('/')
    await expectScreen('Home')

    for (const name of ['History', 'Progress', 'Home']) {
      const link = page.getByRole('link', { name })
      await (hasTouch ? link.tap() : link.click())
      await expectScreen(name)

      await page.reload()
      await expectScreen(name)
    }
  },
)

test('a deep link opens its screen', async ({ page, expectScreen }) => {
  await page.goto('/progress')
  await expectScreen('Progress')
})

test('the tabs work with the keyboard', async ({ page, expectScreen }) => {
  await page.goto('/')
  await expectScreen('Home')

  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'History' })).toBeFocused()
  await page.keyboard.press('Enter')

  await expectScreen('History')
})

test('the security headers are sent, also on a deep link', async ({ page }) => {
  const response = await page.goto('/history')

  const expected = Object.fromEntries(
    Object.entries(securityHeaders).map(([name, value]) => [name.toLowerCase(), value]),
  )
  expect(response?.headers()).toMatchObject(expected)
})

for (const [colorScheme, surface] of [
  ['light', 'rgb(251, 245, 247)'],
  ['dark', 'rgb(21, 12, 34)'],
] as const) {
  test(`the app follows a ${colorScheme} system setting`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')

    await expect(page.locator('#root > div')).toHaveCSS('background-color', surface)
  })
}

test('on a desktop the app is one centred column', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')

  const box = await page.locator('#root > div').boundingBox()

  expect(box?.width).toBe(448)
  expect(box?.x).toBe((1280 - 448) / 2)
})
