import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, expectNoAxeViolations, test } from './fixtures.ts'
import { createExercise } from './layout.ts'

/** The path, with the Shared Routine after `#`, of the sample link of version 1. */
const sample = readFileSync(
  new URL('../src/test/fixtures/share-link-v1.txt', import.meta.url),
  'utf8',
)
  .trim()
  .replace('https://truebeta.example', '')

async function saveRoutine(page: Page) {
  await page.goto('/')
  await page.getByRole('link', { name: 'New routine' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Front lever day')
  await page.getByRole('button', { name: 'Add exercise' }).click()
  await page.getByRole('textbox', { name: 'New exercise' }).fill('Front lever')
  await createExercise(page)
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('link', { name: 'Front lever day' }).click()
}

test('a copied Share link shows the Routine in a browser without data', async ({
  page,
  context,
  browser,
  browserName,
  expectScreen,
}) => {
  if (browserName === 'chromium') {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  }
  await saveRoutine(page)

  const share = page.getByRole('button', { name: 'Share routine' })
  await share.click()
  await expect(share).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByText(/TrueBeta opens this link until/)).toBeVisible()
  await expectScreen('Edit routine')
  await page.getByRole('button', { name: 'Copy link' }).click()
  await expect(page.getByRole('button', { name: 'Copied' })).toBeVisible()
  const link = await page.evaluate(() => navigator.clipboard.readText())
  await page.keyboard.press('Escape')
  await expect(page.getByRole('region', { name: 'Share this routine' })).toBeHidden()
  await expect(share).toBeFocused()

  const other = await browser.newContext()
  const receiver = await other.newPage()
  await receiver.goto(link)
  await expect(receiver.getByRole('heading', { name: 'Front lever day' })).toBeVisible()
  await expect(receiver.getByRole('list', { name: 'Exercises' })).toContainText('Front lever')
  await expectNoAxeViolations(receiver)

  await receiver.getByRole('button', { name: 'Add to my routines' }).click()
  await expect(receiver.getByRole('status').getByText(/added to your routines/)).toHaveText(
    '“Front lever day” is added to your routines.',
  )
  await expectNoAxeViolations(receiver)
  await expect(receiver.getByRole('list', { name: 'Routines' })).toContainText('Front lever day')

  // Opened again, the Exercise is theirs by now.
  await receiver.goto(link)
  await expect(receiver.getByRole('list', { name: 'Exercises' })).toContainText('Yours')
  await expectNoAxeViolations(receiver)
  await other.close()
})

test('a second link takes the place of the first', async ({ page, expectScreen }) => {
  await page.goto(sample)
  await expectScreen('Shared routine')
  await expect(page.getByRole('heading', { name: 'Pull day' })).toBeVisible()

  // Only the part after `#` differs, so nothing is loaded anew.
  await page.goto('/shared#1-cut-off')
  await expectScreen('This link is not complete')
  await expect(page.getByRole('heading', { name: 'Pull day' })).toBeHidden()

  await page.goto(sample)
  await expect(page.getByRole('heading', { name: 'Pull day' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Exercises' })).toContainText('Front lever')
})

test('an expired link says so and shows nothing of the Routine', async ({ page, expectScreen }) => {
  await page.clock.setFixedTime(new Date(2101, 0, 1))
  await page.goto(sample)

  await expectScreen('This link has expired')
  await expect(page.getByText('Front lever')).toHaveCount(0)
  await page.getByRole('link', { name: 'Go to Home' }).click()
  await expectScreen('Home')
})

test('the card with a share menu, and with unsaved changes', async ({ page, expectScreen }) => {
  // None of the browsers of the tests has a share menu.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: () => Promise.resolve() })
  })
  await saveRoutine(page)

  await page.getByRole('button', { name: 'Share routine' }).click()
  await expect(page.getByText(/TrueBeta opens this link until/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Share link' })).toBeVisible()
  await expectScreen('Edit routine')

  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Lever day')
  await expect(page.getByRole('button', { name: 'Share link' })).toBeHidden()
  await expectScreen('Edit routine')
  await page.getByRole('button', { name: 'Save and go on' }).click()
  await expect(page.getByRole('button', { name: 'Share link' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Share this routine' })).toBeFocused()
  await expectScreen('Edit routine')
})
