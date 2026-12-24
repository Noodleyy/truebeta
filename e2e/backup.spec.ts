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
