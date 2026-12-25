import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

// The real colour of the bars can only be seen on a phone. These check what the browser is given.
const manifestLink = (page: Page) => page.locator('link[rel="manifest"]')

async function linkedManifest(page: Page) {
  const href = await manifestLink(page).getAttribute('href')
  const response = await page.request.get(href!)
  return (await response.json()) as Record<string, unknown>
}

for (const [colorScheme, file, surface] of [
  ['light', '/manifest.webmanifest', '#fbf5f7'],
  ['dark', '/manifest-dark.webmanifest', '#150c22'],
] as const) {
  test(`the manifest of a ${colorScheme} system setting has its colours`, async ({
    page,
    expectScreen,
  }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    await expectScreen('Home')
    // The axe scan switches the setting and back, so wait for the link to have followed.
    await expect(manifestLink(page)).toHaveAttribute('href', file)

    expect(await linkedManifest(page)).toMatchObject({
      theme_color: surface,
      background_color: surface,
    })
  })
}

test('the manifest follows the system setting, and only its colours differ', async ({
  page,
  expectScreen,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expectScreen('Home')
  await expect(manifestLink(page)).toHaveAttribute('href', '/manifest.webmanifest')
  const light = await linkedManifest(page)

  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(manifestLink(page)).toHaveAttribute('href', '/manifest-dark.webmanifest')
  const dark = await linkedManifest(page)

  expect(dark).toEqual({ ...light, theme_color: '#150c22', background_color: '#150c22' })
})

for (const [mode, file, surface] of [
  ['Light', '/manifest-pastel.webmanifest', '#f8f8fb'],
  ['Dark', '/manifest-pastel-dark.webmanifest', '#12131b'],
] as const) {
  test(`Pastel in ${mode} has a manifest of its own`, async ({ page, expectScreen }) => {
    await page.goto('/settings')
    await page.getByRole('radio', { name: 'Pastel' }).check()
    await page.getByRole('radio', { name: mode }).check()
    await expectScreen('Settings')

    await expect(manifestLink(page)).toHaveAttribute('href', file)
    expect(await linkedManifest(page)).toMatchObject({
      id: '/',
      start_url: '/',
      theme_color: surface,
      background_color: surface,
    })
  })
}
