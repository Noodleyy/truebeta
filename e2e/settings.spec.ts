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

test('Timer signals stay on after a reload', async ({ page, expectScreen }) => {
  await page.goto('/settings')
  const timerSignals = page.getByRole('switch', { name: 'Timer signals' })
  await expect(timerSignals).not.toBeChecked()
  const box = (await timerSignals.boundingBox())!
  // The whole row turns it, not only the control.
  const row = (await page.locator('label').filter({ has: timerSignals }).boundingBox())!
  expect(row.height).toBeGreaterThanOrEqual(44)
  expect(row.width).toBeGreaterThan(box.width)

  await page.getByText('Timer signals').click()
  await expect(timerSignals).toBeChecked()
  await expectScreen('Settings')

  await page.reload()
  await expectScreen('Settings')
  await expect(timerSignals).toBeChecked()
})
