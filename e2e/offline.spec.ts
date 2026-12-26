import type { Page } from '@playwright/test'
import { securityHeaders } from '../security-headers.ts'
import { expect, test } from './fixtures.ts'
import { createExercise } from './layout.ts'

// Only in Chromium (docs/testing.md).
const offline = { tag: '@offline' }

/** The first visit, up to where Settings says that the app works offline. */
async function visitOnce(page: Page) {
  await page.goto('/settings')
  await expect(page.getByText('Works offline')).toBeVisible()
}

test(
  'after the first visit the app opens offline',
  offline,
  async ({ page, context, expectScreen }) => {
    await visitOnce(page)
    await context.setOffline(true)

    const response = await page.goto('/')

    await expectScreen('Home')
    // From the cache the page is still under the CSP.
    expect(response?.headers()['content-security-policy']).toBe(
      securityHeaders['Content-Security-Policy'],
    )
  },
)

test(
  'deep links work offline, and data survives a reload',
  offline,
  async ({ page, context, expectScreen }) => {
    await visitOnce(page)
    await context.setOffline(true)

    await page.goto('/routines/new')
    await expectScreen('New routine')
    await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
    await page.getByRole('button', { name: 'Add exercise' }).click()
    await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
    await createExercise(page)
    await page.getByRole('button', { name: 'Save routine' }).click()
    await page.getByRole('button', { name: 'Start Pull day' }).click()
    await page.getByRole('button', { name: 'Log set' }).click()
    await expect(page.getByRole('button', { name: 'Set 1, 5 reps' })).toBeVisible()

    await page.reload()
    await expectScreen('Pull-up')
    await expect(page.getByRole('button', { name: 'Set 1, 5 reps' })).toBeVisible()

    await page.goto('/history')
    await expectScreen('History')
    await expect(page.getByRole('link', { name: /Pull day/ })).toBeVisible()
  },
)

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the app can be installed in ${colorScheme}`, offline, async ({ page, context }) => {
    await page.emulateMedia({ colorScheme })
    await visitOnce(page)

    // Chromium's own check of the manifest and its icons.
    const devtools = await context.newCDPSession(page)
    const { url, errors, data } = await devtools.send('Page.getAppManifest')
    expect(url).toContain(colorScheme === 'dark' ? 'manifest-dark' : 'manifest.')
    expect(errors).toEqual([])
    expect(JSON.parse(data!)).toMatchObject({ name: 'TrueBeta', short_name: 'TrueBeta' })
    const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors')
    // Playwright's contexts count as incognito, where nothing can be installed.
    expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([])
  })
}

test('every manifest is there offline', offline, async ({ page, context }) => {
  await visitOnce(page)
  await context.setOffline(true)

  for (const file of [
    '/manifest.webmanifest',
    '/manifest-dark.webmanifest',
    '/manifest-pastel.webmanifest',
    '/manifest-pastel-dark.webmanifest',
    '/manifest-firefox.webmanifest',
    '/manifest-dark-firefox.webmanifest',
    '/manifest-pastel-firefox.webmanifest',
    '/manifest-pastel-dark-firefox.webmanifest',
  ]) {
    // From the page, so that the service worker answers.
    const name = await page.evaluate(async (url) => {
      const manifest = (await (await fetch(url)).json()) as { name: string }
      return manifest.name
    }, file)
    expect(name, file).toBe('TrueBeta')
  }
})
