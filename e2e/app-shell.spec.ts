import { securityHeaders } from '../security-headers.ts'
import { expect, test, goOnWithoutInstalling } from './fixtures.ts'
import { isDesktop, surfaceElement, tabsToHistory } from './layout.ts'

test(
  'the three tabs open their screens, and a reload keeps the screen',
  { tag: '@smoke' },
  async ({ page, expectScreen, hasTouch }) => {
    // Many axe scans, each in light and dark: close to the default timeout in Firefox.
    test.slow()

    await page.goto('/')
    await goOnWithoutInstalling(page)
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

test('the tabs or the sidebar work with the keyboard', async ({ page, expectScreen }) => {
  await page.goto('/progress')
  await expectScreen('Progress')

  for (let tab = tabsToHistory(page); tab > 0; tab--) await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'History' })).toBeFocused()
  await page.keyboard.press('Enter')

  await expectScreen('History')
})

test('the security headers are sent, also on a deep link', async ({ page, expectScreen }) => {
  const response = await page.goto('/history')

  const expected = Object.fromEntries(
    Object.entries(securityHeaders).map(([name, value]) => [name.toLowerCase(), value]),
  )
  expect(response?.headers()).toMatchObject(expected)
  await expectScreen('History')
})

test('the build holds the files that give the host its headers and fallback', async ({
  request,
}) => {
  const headers = await request.get('/_headers')
  const lines = Object.entries(securityHeaders).map(([name, value]) => `  ${name}: ${value}\n`)
  expect(await headers.text()).toBe(`/*\n${lines.join('')}`)

  const redirects = await request.get('/_redirects')
  expect(await redirects.text()).toBe('/*    /index.html    200\n')
})

for (const [colorScheme, surface] of [
  ['light', 'rgb(251, 245, 247)'],
  ['dark', 'rgb(21, 12, 34)'],
] as const) {
  test(`the app follows a ${colorScheme} system setting`, async ({ page, expectScreen }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')

    await expect(surfaceElement(page)).toHaveCSS('background-color', surface)
    await expectScreen('Home')
  })
}

test('between a phone and 1024 px the app is one centred column', async ({
  page,
  expectScreen,
}) => {
  await page.setViewportSize({ width: 900, height: 800 })
  await page.goto('/')
  await expectScreen('Home')

  const box = await page.locator('#root > div').boundingBox()

  expect(box?.width).toBe(448)
  expect(box?.x).toBe((900 - 448) / 2)
})

test('the current place keeps its mark when colours are forced', async ({ page, expectScreen }) => {
  // The sidebar has its own mark (desktop-frame.spec.ts).
  test.skip(isDesktop(page))

  await page.goto('/history')
  await expectScreen('History')
  await page.emulateMedia({ forcedColors: 'active' })

  // The mark is decorative, so it has no role or name to find it by.
  const markIn = (name: string) => page.getByRole('link', { name }).locator('span')
  await expect(markIn('History')).toBeVisible()
  await expect(markIn('Home')).toBeHidden()
  await expect(markIn('Progress')).toBeHidden()
})
