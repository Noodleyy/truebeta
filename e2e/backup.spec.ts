import { readFile } from 'node:fs/promises'
import * as v from 'valibot'
import { exportFileSchema } from '../src/data/exportFormat.ts'
import { expect, test } from './fixtures.ts'

test('a backup is saved from Settings, as a file in format version 2', async ({
  page,
  expectScreen,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'New routine' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Core')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('link', { name: 'Settings' }).click()
  await expect(page.getByText('No backup made yet')).toBeVisible()

  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save backup' }).click()
  const download = await downloading

  expect(download.suggestedFilename()).toMatch(/^truebeta-\d{4}-\d{2}-\d{2}-\d{4}\.json$/)
  const file = v.parse(exportFileSchema, JSON.parse(await readFile(await download.path(), 'utf8')))
  expect(file.routines.map((routine) => routine.name)).toEqual(['Core'])

  await expect(page.getByText(/^Last backup: /)).toBeVisible()
  await expectScreen('Settings')
})

test('a backup is opened from Settings, previewed and merged', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  await page.goto('/settings')

  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await (await choosing).setFiles('src/test/fixtures/export-v1.json')

  await expectSheet('Open backup')
  await expect(page.getByRole('main').getByRole('listitem').first()).toHaveText('5 new')
  await page.getByRole('button', { name: 'Merge' }).click()

  await expect(page.getByText('Backup merged')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open backup' })).toBeFocused()
  await expectScreen('Settings')

  await page.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByRole('link', { name: /Lever day/ })).toBeVisible()
})

test('all data is replaced by a backup, after saving the current data', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'New routine' }).click()
  await page.getByRole('textbox', { name: 'Name' }).fill('Core')
  await page.getByRole('button', { name: 'Save routine' }).click()
  await page.getByRole('link', { name: 'Settings' }).click()

  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await (await choosing).setFiles('src/test/fixtures/export-v1.json')
  // The label is the large target around the radio button.
  await page.getByRole('radio', { name: 'Replace' }).check()
  await expectSheet('Open backup')

  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save current data' }).click()
  await downloading
  await expect(page.getByText(/^Download started/)).toBeVisible()
  await page.getByRole('button', { name: 'Replace' }).click()

  await expect(page.getByText('All data replaced')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open backup' })).toBeFocused()
  await expectScreen('Settings')

  await page.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByRole('link', { name: /Lever day/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /Core/ })).toHaveCount(0)
})
