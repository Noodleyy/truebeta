import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { expectEditing, finishPrescription } from './layout.ts'

// Tensing and relaxing, with a scan of each state on a phone and on desktop. No screen makes a
// Pancake routine yet, so it comes from a prepared Export file.

const stamp = { createdAt: 1798600000000, updatedAt: 1798600000000, deletedAt: null }
const exerciseId = '6a4f1c2e-9b3d-4e57-8a10-5c7d9e2f3b01'

const backup = {
  format: 'truebeta-export',
  formatVersion: 5,
  exportedAt: 1798700000000,
  appVersion: '0.8.0',
  exercises: [
    {
      ...stamp,
      id: exerciseId,
      name: 'Standing pancake hang',
      measureType: 'reps',
      stretch: 'pancake-hang',
    },
  ],
  routines: [
    {
      ...stamp,
      id: '6a4f1c2e-9b3d-4e57-8a10-5c7d9e2f3b02',
      name: 'Pancake',
      icon: 'flexibility',
      colour: 4,
      prescriptions: [
        {
          id: '6a4f1c2e-9b3d-4e57-8a10-5c7d9e2f3b03',
          exerciseId,
          sets: { min: 3, max: 3 },
          amount: { min: 3, max: 3 },
          rest: { min: 90, max: 90 },
          tensing: { tense: 5, relax: 5 },
        },
      ],
      pancake: { rhythm: 5 },
    },
  ],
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

const dose = '3 × 3 reps · 5 s pull, 5 s relax'

/** The path, with the Shared Routine after `#`, of the sample link of version 2. */
const sample = readFileSync(
  new URL('../src/test/fixtures/share-link-v2.txt', import.meta.url),
  'utf8',
)
  .trim()
  .replace('https://truebeta.example', '')

test('tensing and relaxing is changed in the editor and read while logging', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  await openBackup(page)
  await page.goto('/')
  await page.getByRole('link', { name: 'Pancake', exact: true }).click()
  await expectScreen('Edit routine')
  const row = page.getByRole('button', { name: /^Standing pancake hang/ })
  await row.click()
  await expect(page.getByRole('radio', { name: 'Tense and relax' })).toBeChecked()
  await expectEditing(page, 'Standing pancake hang', { expectScreen, expectSheet }, 'Edit routine')

  await page.getByRole('radio', { name: 'Tempo' }).check()
  await expect(page.getByRole('textbox', { name: 'Tempo' })).toBeVisible()
  await expectEditing(page, 'Standing pancake hang', { expectScreen, expectSheet }, 'Edit routine')

  await page.getByRole('radio', { name: 'Tense and relax' }).check()
  await page.getByRole('button', { name: 'Increase pull seconds' }).click()
  await finishPrescription(page)
  await expect(row).toContainText('6 s pull, 5 s relax')
  await page.getByRole('button', { name: 'Save routine' }).click()

  await page.getByRole('button', { name: 'Start Pancake' }).click()
  await expect(page.getByText('3 × 3 reps · 6 s pull, 5 s relax')).toBeVisible()
  await expectScreen('Standing pancake hang')
})

test('a Share link with tensing and relaxing shows them', async ({ page, expectScreen }) => {
  await page.goto(sample)
  await expect(page.getByRole('list', { name: 'Exercises' })).toContainText(
    dose.replace('3 × 3 reps', '2–3 × 3–6 reps').replace('pull', 'tense'),
  )
  await expectScreen('Shared routine')
})
