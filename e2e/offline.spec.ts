import type { Page } from '@playwright/test'
import { securityHeaders } from '../security-headers.ts'
import { expect, test } from './fixtures.ts'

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
    await page.getByRole('button', { name: 'Create exercise' }).click()
    await expect(page.getByRole('dialog')).toBeHidden()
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

test('the app can be installed', offline, async ({ page, context }) => {
  await visitOnce(page)

  // Chromium's own check of the manifest and its icons.
  const devtools = await context.newCDPSession(page)
  const { errors, data } = await devtools.send('Page.getAppManifest')
  expect(errors).toEqual([])
  expect(JSON.parse(data!)).toMatchObject({ name: 'TrueBeta', short_name: 'TrueBeta' })
  const { installabilityErrors } = await devtools.send('Page.getInstallabilityErrors')
  // Playwright's contexts count as incognito, where nothing can be installed.
  expect(installabilityErrors.filter(({ errorId }) => errorId !== 'in-incognito')).toEqual([])
})
