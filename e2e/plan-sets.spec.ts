import { expect, test } from './fixtures.ts'
import { editingPart, expectEditing, finishPrescription, isDesktop } from './layout.ts'

// The editor of a Routine of a Plan. No screen adds a Plan yet, so it comes from a backup.

const stamp = { createdAt: 1, updatedAt: 1, deletedAt: null }
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const exactly = (n: number) => ({ min: n, max: n })

/** A 6-week Plan with one Routine, in week 2. */
const backup = {
  format: 'truebeta-export',
  formatVersion: 4,
  exportedAt: 1,
  appVersion: '0.7.0',
  exercises: [{ ...stamp, id: id(1), name: 'Pull-up', measureType: 'reps' }],
  routines: [
    {
      ...stamp,
      id: id(2),
      name: 'Hypertrophy 1',
      icon: 'strength',
      colour: 1,
      prescriptions: [
        {
          id: id(3),
          exerciseId: id(1),
          sets: exactly(2),
          laterSets: [3, 3, 4, 4, 1].map(exactly),
          amount: { min: 8, max: 12 },
        },
      ],
    },
  ],
  sessions: [],
  plans: [
    {
      ...stamp,
      id: id(4),
      builtIn: 'front-lever-hypertrophy',
      name: 'Front lever hypertrophy',
      weeks: 6,
      routines: [{ routineId: id(2), kind: 'hypertrophy' }],
      restRules: [],
    },
  ],
  cycles: [{ ...stamp, id: id(5), planId: id(4), choice: { id: id(6), week: 2, at: 1 } }],
}

test('the Sets of each week are set in the editor, and fit', async ({
  page,
  expectScreen,
  expectSheet,
}) => {
  await page.goto('/settings')
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await (
    await choosing
  ).setFiles({
    name: 'plan.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('button', { name: 'Merge' }).click()
  await expect(page.getByText('Backup merged')).toBeVisible()

  await page.goto(`/routines/${id(2)}`)
  await expect(page.getByText('Shown with the sets of week 2')).toBeVisible()
  await expectScreen('Edit routine')

  // The narrowest phone that is supported.
  if (!isDesktop(page)) await page.setViewportSize({ width: 320, height: 700 })
  const row = page.getByRole('button', { name: /^Pull-up/ })
  await row.click()
  await expectEditing(page, 'Pull-up', { expectScreen, expectSheet }, 'Edit routine')
  const editing = editingPart(page, 'Pull-up')
  const weeks = editing.getByRole('group', { name: /^Week / })
  await expect(weeks).toHaveCount(6)
  const box = (await editing.boundingBox())!
  for (const week of await weeks.all()) {
    const each = (await week.boundingBox())!
    expect(each.x).toBeGreaterThanOrEqual(box.x)
    expect(each.x + each.width).toBeLessThanOrEqual(box.x + box.width)
  }

  await editing.getByRole('button', { name: 'More sets in week 2' }).press('Enter')
  await finishPrescription(page)
  await expect(row).toContainText('4 × 8–12')

  await page.getByRole('button', { name: 'Share routine' }).click()
  await page.getByRole('button', { name: 'Save and go on' }).click()
  await expect(page.getByText('Only the sets of week 1 go along')).toBeVisible()
  await expectScreen('Edit routine')
})
