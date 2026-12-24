import { readFile } from 'node:fs/promises'
import * as v from 'valibot'
import { exportFileSchema } from '../src/data/exportFormat.ts'
import { expect, test } from './fixtures.ts'

test('a backup is saved from Settings, as a file in format version 1', async ({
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

  expect(download.suggestedFilename()).toMatch(/^training-tracker-\d{4}-\d{2}-\d{2}-\d{4}\.json$/)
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
  await expect(page.getByRole('listitem').first()).toHaveText('5 new')
  await page.getByRole('button', { name: 'Merge' }).click()

  await expect(page.getByText('Backup merged')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Open backup' })).toBeFocused()
  await expectScreen('Settings')

  await page.getByRole('link', { name: 'Home' }).click()
  await expect(page.getByRole('link', { name: /Lever day/ })).toBeVisible()
})
