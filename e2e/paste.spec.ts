import { readFileSync } from 'node:fs'
import { expect, test } from './fixtures.ts'

/** The sample link of version 1, of another address than the one under test. */
const sample = readFileSync(
  new URL('../src/test/fixtures/share-link-v1.txt', import.meta.url),
  'utf8',
).trim()

// Without the "Paste" button: WebKit gives the real clipboard of the PC.
test('a link in a chat message is pasted from "New routine"', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'New routine' }).click()
  await expectScreen('New routine')
  await page.getByRole('button', { name: 'Paste a shared routine' }).click()
  await expectSheet('Paste a link')

  const field = page.getByRole('textbox', { name: 'Link to a shared routine' })
  await field.fill('See you Friday')
  await expect(page.getByRole('alert')).toHaveText('This is not a link to a TrueBeta routine.')
  await expectSheet('Paste a link')
  await field.fill(`Try this one: ${sample} Good luck!`)

  await expectScreen('Shared routine')
  await expect(page.getByRole('heading', { name: 'Pull day' })).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByText(/Already use TrueBeta somewhere else/)).toBeVisible()
})
