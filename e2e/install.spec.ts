import type { Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures.ts'
import { createExercise, openExercises } from './layout.ts'

/** The path, with the Shared Routine after `#`, of the sample link of version 1. */
const sample = readFileSync(
  new URL('../src/test/fixtures/share-link-v1.txt', import.meta.url),
  'utf8',
)
  .trim()
  .replace('https://truebeta.example', '')

/** A Session with one logged Set, and back on Home. */
async function finishASession(page: Page) {
  await page.goto('/routines/new')
  await page.getByRole('textbox', { name: 'Name' }).fill('Pull day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Pull-up')
  await createExercise(page)
  await page.getByRole('button', { name: 'Save routine' }).click()

  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await page.getByRole('button', { name: 'Log set' }).click()
  await expect(page.getByRole('button', { name: /^Set 1, 5/ })).toBeVisible()
  await openExercises(page)
  await page.getByRole('link', { name: 'Finish' }).click()
  await page.getByRole('link', { name: 'Done' }).click()
}

test('the install card starts the browser’s dialog, or goes for good', async ({
  page,
  expectScreen,
}) => {
  test.slow()
  await finishASession(page)
  // No test browser offers to install by itself, so the test does what Chrome would.
  await page.evaluate(() => {
    window.dispatchEvent(
      Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
        prompt: () => Promise.resolve({ outcome: 'dismissed' }),
      }),
    )
  })
  await expect(page.getByRole('button', { name: 'Install app' })).toBeVisible()
  await expectScreen('Home')

  await page.getByRole('button', { name: 'Dismiss' }).click()
  await expect(page.getByText(/still install it from Settings/)).toBeFocused()

  await page.reload()
  await expectScreen('Home')
  await expect(page.getByRole('button', { name: 'Install app' })).toBeHidden()
})

test.describe('on Firefox for Android', () => {
  test.use({
    userAgent: 'Mozilla/5.0 (Android 16; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0',
  })

  test('the card opens a picture guide', async ({ page, expectSheet }) => {
    test.slow()
    await finishASession(page)
    await page.getByRole('button', { name: 'Install app' }).click()
    await expectSheet('Install the app')
    await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(2)
  })
})

test.describe('on an iPhone', () => {
  test.use({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1',
  })

  test('the first visit asks to install, and can go on without', async ({ page, expectScreen }) => {
    await page.goto('/')
    await expectScreen('Install the app')
    await expect(page.getByRole('listitem')).toHaveCount(3)

    await page.getByRole('button', { name: 'Continue without installing' }).click()
    await expectScreen('Home')

    await page.reload()
    await expectScreen('Home')
  })

  test('a Shared Routine shows first, and adding it asks to install', async ({
    page,
    expectScreen,
    expectSheet,
  }) => {
    await page.goto(sample)
    await expectScreen('Shared routine')

    await page.getByRole('button', { name: 'Add to my routines' }).click()
    await expectSheet('Install the app')

    await page.getByRole('button', { name: 'Add without installing' }).click()
    await expect(page.getByText('“Pull day” is added to your routines.')).toBeVisible()
    await expectScreen('Home')
  })
})
