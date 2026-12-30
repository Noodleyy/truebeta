import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { continueSession } from './layout.ts'

/** The path, with the Shared Routine after `#`, of the sample link of version 1. */
const sample = readFileSync(
  new URL('../src/test/fixtures/share-link-v1.txt', import.meta.url),
  'utf8',
)
  .trim()
  .replace('https://truebeta.example', '')

const addButton = (page: Page) => page.getByRole('button', { name: 'Add to my routines' })
const added = (page: Page, name: string) => page.getByText(`“${name}” is added to your routines.`)

test('a link opened during a Session leaves it as it was', async ({ page, expectScreen }) => {
  await page.goto(sample)
  // In view without scrolling, also where the list is longer than the screen.
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 360 })
  await expect(addButton(page)).toBeInViewport({ ratio: 1 })
  await addButton(page).click()
  await expect(added(page, 'Pull day')).toBeVisible()
  await page.setViewportSize({ width: page.viewportSize()!.width, height: 800 })

  await page.getByRole('button', { name: 'Start Pull day' }).click()
  await page.getByRole('button', { name: 'Log set' }).click()
  const logged = page.getByRole('button', { name: 'Set 1, 10 seconds' })
  await expect(logged).toBeVisible()

  await page.goto(sample)
  await expectScreen('Shared routine')
  await addButton(page).click()
  await expect(added(page, 'Pull day (2)')).toBeVisible()
  await expectScreen('Home')

  await continueSession(page, 'Pull day')
  await expect(logged).toBeVisible()
  await expect(page.getByRole('timer', { name: 'Rest timer' })).toBeVisible()
})

// Only in Chromium (docs/testing.md).
test('a Share link opens offline', { tag: '@offline' }, async ({ page, context, expectScreen }) => {
  await page.goto('/settings')
  await expect(page.getByText('Works offline')).toBeVisible()
  await context.setOffline(true)

  await page.goto(sample)

  await expectScreen('Shared routine')
  await addButton(page).click()
  await expect(added(page, 'Pull day')).toBeVisible()
})
