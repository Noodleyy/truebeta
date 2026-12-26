import { expect, goOnWithoutInstalling, test } from './fixtures.ts'

test('a new athlete starts the first Routine from its hologram', async ({ page, expectScreen }) => {
  await page.goto('/')
  await goOnWithoutInstalling(page)
  await expect(page.getByText('Everything stays on this device.')).toBeVisible()
  await expectScreen('Home')

  await page.getByRole('link', { name: 'Your first routine' }).click()

  await expectScreen('New routine')
})

test('the sheen stands still with reduced motion', async ({ page, expectScreen }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await goOnWithoutInstalling(page)
  // Decoration, so it has no role or name to find it by.
  const sheen = page.getByRole('link', { name: 'Your first routine' }).locator('.sheen')
  await expect(sheen).toHaveCSS('animation-name', 'sheen')

  await page.emulateMedia({ reducedMotion: 'reduce' })

  await expect(sheen).toHaveCSS('animation-name', 'none')
  await expectScreen('Home')
})
