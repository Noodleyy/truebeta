// No screen adds the stretches yet, so the Exercise comes from a prepared Export file.
import type { Page } from '@playwright/test'
import { expect } from './fixtures.ts'

const backup = (stretch: string) => ({
  format: 'truebeta-export',
  formatVersion: 5,
  exportedAt: 1798700000000,
  appVersion: '0.8.0',
  exercises: [
    {
      id: '6a4f1c2e-9b3d-4e57-8a10-5c7d9e2f3b01',
      createdAt: 1798600000000,
      updatedAt: 1798600000000,
      deletedAt: null,
      name: 'Pancake morning',
      measureType: 'reps',
      stretch,
    },
  ],
  routines: [],
  sessions: [],
  plans: [],
  cycles: [],
  measurements: [],
  photos: [],
})

/** Starts a Session of an Exercise that is this stretch, on its logging screen. */
export async function logStretch(page: Page, stretch: string) {
  await page.goto('/settings')
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await (
    await choosing
  ).setFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup(stretch))),
  })
  await page.getByRole('button', { name: 'Merge' }).click()
  await expect(page.getByText('Backup merged')).toBeVisible()
  await page.goto('/')
  await page.getByRole('button', { name: 'Start empty session' }).click()
  await page.getByRole('button', { name: /^Pancake morning/ }).click()
}
