import { expect, test } from './fixtures.ts'
import { isDesktop } from './layout.ts'

test('Settings opens from Home, and About from Settings', async ({ page, expectScreen }) => {
  // Many axe scans, each in light and dark.
  test.slow()

  await page.goto('/')
  await page.getByRole('link', { name: 'Settings' }).click()
  await expectScreen('Settings')

  // On desktop the text of About is beside the settings, and the screen has its URL only.
  if (isDesktop(page)) await page.goto('/settings/about')
  else await page.getByRole('link', { name: 'About this app' }).click()
  await expectScreen('About this app')
  await expect(page.getByText(/^Version \d+\.\d+\.\d+$/)).toBeVisible()

  await page.getByRole('link', { name: 'Back' }).click()
  await expectScreen('Settings')
})
