import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'

// The explanation of a stretch while logging, with a scan of each state on a phone and on desktop.
// No screen adds the stretches yet, so the Exercise comes from a prepared Export file.

const backup = {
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
      stretch: 'pancake-good-morning',
    },
  ],
  routines: [],
  sessions: [],
  plans: [],
  cycles: [],
  measurements: [],
  photos: [],
}

async function openBackup(page: Page) {
  await page.goto('/settings')
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await (
    await choosing
  ).setFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', { name: 'Merge' }).click()
  await expect(page.getByText('Backup merged')).toBeVisible()
}

test('a stretch is explained while it is logged', async ({ page, expectScreen, expectSheet }) => {
  await openBackup(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Start empty session' }).click()
  await page.getByRole('button', { name: /^Pancake morning/ }).click()
  const info = page.getByRole('button', { name: 'How to do Pancake good morning' })
  await expect(info).toBeVisible()
  await expectScreen('Pancake morning')

  await info.click()
  await expectSheet('Pancake good morning')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(info).toBeFocused()
})
