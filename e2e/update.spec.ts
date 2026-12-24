import type { Page } from '@playwright/test'
import { appendFile, cp } from 'node:fs/promises'
import { preview } from 'vite'
import { expect, expectNoAxeViolations, test } from './fixtures.ts'

// Needs a service worker, so only in Chromium (docs/testing.md).
const offline = { tag: '@offline' }

/** Set on a page, and gone once it has reloaded. */
const mark = (page: Page) => page.evaluate(() => Object.assign(window, { before: true }))
const reloaded = (page: Page) => page.evaluate(() => !('before' in window)).catch(() => false)

test(
  'a new version waits during a Session, and is applied on Home in every tab',
  offline,
  async ({ page, context, expectScreen, expectSheet }, testInfo) => {
    test.slow()
    // A server of its own, so that no other test sees the new version.
    const outDir = testInfo.outputPath('dist')
    await cp('dist', outDir, { recursive: true })
    const server = await preview({
      build: { outDir },
      preview: { host: '127.0.0.1', port: 0, open: false },
      logLevel: 'silent',
    })

    try {
      const origin = server.resolvedUrls!.local[0]!.replace(/\/$/, '')
      // The tab of the first visit, which had no service worker when it loaded.
      await page.goto(`${origin}/settings`)
      await expect(page.getByText('Works offline')).toBeVisible()
      await expectScreen('Settings')
      await page.getByRole('link', { name: 'Back' }).click()
      await expectScreen('Home')
      await page.getByRole('button', { name: 'Start empty session' }).click()
      await expectSheet('Add exercise')
      await mark(page)

      // A new version is any change to the service worker.
      await appendFile(`${outDir}/sw.js`, '\n// a new version\n')
      const other = await context.newPage()
      await other.goto(`${origin}/history`)
      await expect(other.getByRole('heading', { level: 1, name: 'History' })).toBeVisible()
      await expectNoAxeViolations(other)
      await mark(other)
      await expect
        .poll(() =>
          other.evaluate(async () =>
            Boolean((await navigator.serviceWorker.getRegistration())?.waiting),
          ),
        )
        .toBe(true)
      // The other tab is on Home, but the Session makes it wait.
      await other.getByRole('link', { name: 'Home' }).click()
      await expect(other.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible()
      await expectNoAxeViolations(other)
      // Longer than the app takes to look again.
      await other.waitForTimeout(2500)
      expect(await reloaded(page)).toBe(false)
      expect(await reloaded(other)).toBe(false)

      await page.getByRole('button', { name: 'Close' }).click()
      await expectScreen('Session')
      await page.getByRole('link', { name: 'Back' }).click()

      await expect.poll(() => reloaded(page)).toBe(true)
      await expect.poll(() => reloaded(other)).toBe(true)
      await expectScreen('Home')
    } finally {
      await server.close()
    }
  },
)
