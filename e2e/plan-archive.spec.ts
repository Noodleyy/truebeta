import { expect, goOnWithoutInstalling, test } from './fixtures.ts'

// Archiving a Plan, and bringing it back or deleting it, from a prepared Export file.

const made = Date.UTC(2026, 11, 1)
const stamps = { createdAt: made, updatedAt: made, deletedAt: null }

const routines = ['Skill 1', 'Hypertrophy 1'].map((name, index) => ({
  ...stamps,
  id: `routine-${index}`,
  name,
  icon: 'power',
  colour: 1,
  prescriptions: [
    { id: `p-${index}`, exerciseId: 'row', sets: { min: 2, max: 2 }, amount: { min: 1, max: 5 } },
  ],
}))

const backup = {
  format: 'truebeta-export',
  formatVersion: 4,
  exportedAt: made,
  appVersion: '0.7.0',
  exercises: [{ ...stamps, id: 'row', name: 'Front lever row', measureType: 'reps' }],
  routines,
  sessions: [],
  plans: [
    {
      ...stamps,
      id: 'plan',
      builtIn: 'front-lever-hypertrophy',
      name: 'Front lever hypertrophy',
      weeks: 6,
      routines: routines.map(({ id }) => ({ routineId: id, kind: 'skill' })),
      restRules: [],
    },
  ],
  cycles: [{ ...stamps, id: 'cycle', planId: 'plan', choice: { id: 'choice', week: 3, at: made } }],
}

test('archiving a Plan, and deleting it', async ({ page, expectScreen }) => {
  await page.goto('/')
  await goOnWithoutInstalling(page)
  await page.getByLabel('Backup file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('dialog').getByRole('button', { name: 'Merge' }).click()
  await expect(page.getByText('Backup merged')).toBeVisible()

  const name = 'Front lever hypertrophy'
  await page.goto('/plans/plan')
  await expect(page.getByRole('button', { name: 'Archive plan' })).toBeVisible()
  await expectScreen(name)
  await page.getByRole('button', { name: 'Archive plan' }).click()

  // The message, and the one item in the Archived group.
  await expect(page.getByText(`${name} archived`)).toBeVisible()
  await page.getByText('Archived', { exact: true }).click()
  await expect(page.getByText('Plan with 2 routines')).toBeVisible()
  await expectScreen('Home')

  // Deleting asks nothing, and Undo has the focus, also on a phone's screen.
  await page.getByRole('button', { name: `Delete ${name}` }).click()
  await expect(page.getByText(`${name} deleted`)).toBeInViewport()
  const undo = page.getByRole('button', { name: 'Undo' })
  await expect(undo).toBeFocused()
  await expectScreen('Home')
  await undo.click()

  await page.getByText('Archived', { exact: true }).click()
  await page.getByRole('button', { name: `Bring back ${name}` }).click()
  await expect(page.getByRole('heading', { name })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start cycle' })).toBeVisible()
  await expectScreen('Home')
})
