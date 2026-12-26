import type { Locator } from '@playwright/test'
import { expect, test } from './fixtures.ts'

// What only a browser can tell about Settings on desktop: its two columns are CSS.

const box = async (locator: Locator) => (await locator.boundingBox())!

test('the settings are on the left and About this app on the right', async ({
  page,
  expectScreen,
}) => {
  await page.goto('/settings')
  await expectScreen('Settings')

  const settings = await box(page.getByRole('button', { name: 'Save backup' }))
  const appearance = await box(page.getByRole('region', { name: 'Appearance' }))
  const about = await box(page.getByRole('region', { name: 'About this app' }))
  expect(about.width).toBe(320)
  expect(about.x).toBeGreaterThan(appearance.x + appearance.width)
  expect(about.x).toBeGreaterThan(settings.x + settings.width)
  // Level with the first card, below the header.
  expect(about.y).toBeLessThan(settings.y)
  await expect(page.getByRole('link', { name: 'Back' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'About this app' })).toHaveCount(0)
})
