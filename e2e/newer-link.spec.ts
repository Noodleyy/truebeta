import { readFileSync } from 'node:fs'
import { cp } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { build, preview } from 'vite'
import { expect, test } from './fixtures.ts'

// Needs a service worker, so only in Chromium (docs/testing.md).
const offline = { tag: '@offline' }

/** The sample link of version 1, with the number of a version that this build does not have. */
const newer = readFileSync(
  new URL('../src/test/fixtures/share-link-v1.txt', import.meta.url),
  'utf8',
)
  .trim()
  .replace('https://truebeta.example', '')
  .replace('#1-', '#2-')

/** The app as a later version would be: it reads the same format under the number 2. */
async function buildNewerApp(outDir: string) {
  let changed = false
  await build({
    logLevel: 'silent',
    build: { outDir, emptyOutDir: true },
    plugins: [
      {
        name: 'a-later-version-of-the-link',
        enforce: 'pre',
        transform(code, id) {
          if (!id.endsWith('/src/data/shareLink.ts')) return
          const version = /^const version = 1\b/m
          changed = version.test(code)
          return code.replace(version, 'const version = 2')
        },
      },
    ],
  })
  expect(changed, 'the version of the format was found').toBe(true)
}

/** The first visit, up to where Settings says that the app works offline. */
async function visitOnce(page: Page, origin = '') {
  await page.goto(`${origin}/settings`)
  await expect(page.getByText('Works offline')).toBeVisible()
}

test('a link from a newer version says so when there is no update', async ({
  page,
  expectScreen,
}) => {
  await page.goto(newer)

  await expectScreen('This link needs a newer TrueBeta')
  await page.getByRole('link', { name: 'Go to Home' }).click()
  await expectScreen('Home')
})

test('while it looks for an update, the page says so', offline, async ({ page, expectScreen }) => {
  await visitOnce(page)
  // A check for an update that takes its time.
  await page.addInitScript(() => {
    ServiceWorkerRegistration.prototype.update = () => new Promise(() => {})
  })

  await page.goto(newer)

  await expect(page.getByRole('status').getByText('Looking for an update…')).toBeVisible()
  await expectScreen('Shared routine')
})

test(
  'a link from a newer version opens after the app has updated itself',
  offline,
  async ({ page, expectScreen }, testInfo) => {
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
      await visitOnce(page, origin)
      await expectScreen('Settings')
      await buildNewerApp(outDir)
      let loads = 0
      page.on('load', () => loads++)

      await page.goto(`${origin}${newer}`)

      await expect(page.getByRole('heading', { name: 'Pull day' })).toBeVisible()
      await expectScreen('Shared routine')
      // The visit, and the one reload of the update.
      expect(loads).toBe(2)
    } finally {
      await server.close()
    }
  },
)
