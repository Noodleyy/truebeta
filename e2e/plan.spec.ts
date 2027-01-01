import { expect, goOnWithoutInstalling, test } from './fixtures.ts'

const made = Date.UTC(2026, 11, 1)
const stamps = { createdAt: made, updatedAt: made, deletedAt: null }

/** A Plan in week 3 of 6. Until a plan can be added in the app, it comes from a backup. */
const backup = {
  format: 'truebeta-export',
  formatVersion: 4,
  exportedAt: made,
  appVersion: '0.7.0',
  exercises: [{ ...stamps, id: 'row', name: 'Front lever row', measureType: 'reps' }],
  routines: [
    {
      ...stamps,
      id: 'skill',
      name: 'Skill 1',
      icon: 'power',
      colour: 1,
      prescriptions: [
        { id: 'first', exerciseId: 'row', sets: { min: 2, max: 2 }, amount: { min: 1, max: 5 } },
      ],
    },
  ],
  sessions: [],
  plans: [
    {
      ...stamps,
      id: 'plan',
      builtIn: 'front-lever-hypertrophy',
      name: 'Front lever hypertrophy',
      weeks: 6,
      routines: [{ routineId: 'skill', kind: 'skill' }],
      restRules: [],
    },
  ],
  cycles: [{ ...stamps, id: 'cycle', planId: 'plan', choice: { id: 'choice', week: 3, at: made } }],
}

test('the page of a Plan, week by week', async ({ page, expectScreen }) => {
  await page.goto('/')
  await goOnWithoutInstalling(page)
  await page.getByLabel('Backup file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup)),
  })
  await page.getByRole('dialog').getByRole('button', { name: 'Merge' }).click()
  await expect(page.getByText('Backup merged')).toBeVisible()

  await page.goto('/plans/plan')
  const name = 'Front lever hypertrophy'
  await expect(page.getByRole('button', { name: 'Week 3, this week' })).toBeVisible()
  await expectScreen(name)

  // Another week, with more Sets, which are kept.
  await page.getByRole('button', { name: 'Week 5' }).click()
  await page.getByRole('button', { name: 'Increase sets of Front lever row in week 5' }).click()
  const sets = page.getByRole('status', { name: 'Sets of Front lever row in week 5' })
  await expect(sets).toHaveText('3')
  await expectScreen(name)
  await page.reload()
  await page.getByRole('button', { name: 'Week 5' }).click()
  await expect(sets).toHaveText('3')

  await page.getByRole('button', { name: 'Go to this week' }).click()
  await expect(page.getByRole('button', { name: 'Week 5, this week' })).toBeFocused()

  await page.getByRole('button', { name: 'Stop cycle' }).click()
  await expect(page.getByRole('button', { name: 'Start cycle' })).toBeVisible()
  await page.getByText('How this plan works').click()
  await expect(page.getByRole('link', { name: 'Video' })).toBeVisible()
  await expectScreen(name)

  // The Deload week, to finish.
  await page.getByRole('button', { name: 'Start cycle' }).click()
  await page.getByRole('button', { name: 'Week 6, deload' }).click()
  await page.getByRole('button', { name: 'Go to this week' }).click()
  await expect(page.getByRole('button', { name: 'Finish cycle' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Week 6 of 6 · Deload' })).toBeVisible()
  await expectScreen(name)
  await page.getByRole('button', { name: 'Finish cycle' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Home' })).toBeVisible()
})
