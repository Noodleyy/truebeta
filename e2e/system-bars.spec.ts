import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

// The real colour of the bars can only be seen on a phone. These check what the browser is given.
const manifestLink = (page: Page) => page.locator('link[rel="manifest"]')

async function linkedManifest(page: Page) {
  const href = await manifestLink(page).getAttribute('href')
  const response = await page.request.get(href!)
  return (await response.json()) as Record<string, unknown>
}

/** Firefox has files of its own, where the status bar's `surface` is also the theme colour. */
const expected = (browserName: string, file: string, surface: string, card: string) =>
  browserName === 'firefox'
    ? { href: `/${file}-firefox.webmanifest`, theme: surface }
    : { href: `/${file}.webmanifest`, theme: card }

for (const [colorScheme, file, surface, card] of [
  ['light', 'manifest', '#fbf5f7', '#ffffff'],
  ['dark', 'manifest-dark', '#150c22', '#231735'],
] as const) {
  test(`the manifest of a ${colorScheme} system setting has its colours`, async ({
    page,
    browserName,
    expectScreen,
  }) => {
    const { href, theme } = expected(browserName, file, surface, card)
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    await expectScreen('Home')
    // The axe scan switches the setting and back, so wait for the link to have followed.
    await expect(manifestLink(page)).toHaveAttribute('href', href)

    expect(await linkedManifest(page)).toMatchObject({
      theme_color: theme,
      background_color: surface,
    })
    // Chrome colours the status bar with this one.
    await expect(
      page.locator(`meta[name="theme-color"][media="(prefers-color-scheme: ${colorScheme})"]`),
    ).toHaveAttribute('content', surface)
  })
}

test('the manifest follows the system setting', async ({ page, browserName, expectScreen }) => {
  const light = expected(browserName, 'manifest', '#fbf5f7', '#ffffff')
  const dark = expected(browserName, 'manifest-dark', '#150c22', '#231735')
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  await expectScreen('Home')
  await expect(manifestLink(page)).toHaveAttribute('href', light.href)

  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(manifestLink(page)).toHaveAttribute('href', dark.href)
})

for (const [mode, file, surface, card] of [
  ['Light', 'manifest-pastel', '#f8f8fb', '#ffffff'],
  ['Dark', 'manifest-pastel-dark', '#12131b', '#1e202c'],
] as const) {
  test(`Pastel in ${mode} has a manifest of its own`, async ({
    page,
    browserName,
    expectScreen,
  }) => {
    const { href, theme } = expected(browserName, file, surface, card)
    await page.goto('/settings')
    await page.getByRole('radio', { name: 'Pastel' }).check()
    await page.getByRole('radio', { name: mode }).check()
    await expectScreen('Settings')

    await expect(manifestLink(page)).toHaveAttribute('href', href)
    expect(await linkedManifest(page)).toMatchObject({
      theme_color: theme,
      background_color: surface,
    })
  })
}

test('the manifests differ in their colours only', async ({ page }) => {
  const manifests = await Promise.all(
    ['', '-dark', '-pastel', '-pastel-dark']
      .flatMap((name) => [name, `${name}-firefox`])
      .map(async (name) => {
        const response = await page.request.get(`/manifest${name}.webmanifest`)
        return (await response.json()) as Record<string, unknown>
      }),
  )

  const [first] = manifests
  expect(first).toMatchObject({ id: '/', start_url: '/', scope: '/', name: 'TrueBeta' })
  for (const manifest of manifests) {
    const { theme_color, background_color } = manifest
    expect(manifest).toEqual({ ...first, theme_color, background_color })
  }
})
