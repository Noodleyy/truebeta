import { expect, goOnWithoutInstalling, test } from './fixtures.ts'

const made = Date.UTC(2026, 11, 1, 12)
const stamps = { createdAt: made, updatedAt: made, deletedAt: null }
const day = 86_400_000

const range = { min: 3, max: 10 }
const prescription = {
  id: 'hold',
  exerciseId: 'hold',
  sets: { min: 1, max: 1 },
  amount: range,
}

/** A Session of one Set of the hold, that many days after the Plan was made. */
const session = (cycleId: string, week: number, days: number, step: string, value: number) => ({
  ...stamps,
  id: `${cycleId}-${week}`,
  startedAt: made + days * day,
  note: '',
  routineId: 'skill',
  planId: 'plan',
  cycleId,
  week,
  deload: false,
  weekChoiceId: cycleId,
  prescriptions: [prescription],
  exercises: [
    {
      id: 'done',
      exerciseId: 'hold',
      prescriptionId: 'hold',
      step,
      sets: [{ measureType: 'seconds', value }],
    },
  ],
})

/** Finished and stopped Cycles with their Sessions, which only a backup can bring at once. */
const backup = {
  format: 'truebeta-export',
  formatVersion: 4,
  exportedAt: made,
  appVersion: '0.7.0',
  exercises: [
    {
      ...stamps,
      id: 'hold',
      name: 'Front lever hold',
      measureType: 'seconds',
      ladder: [
        { id: 'tuck', name: 'Tuck' },
        { id: 'advanced', name: 'Advanced tuck' },
      ],
    },
  ],
  routines: [
    {
      ...stamps,
      id: 'skill',
      name: 'Skill 1',
      icon: 'power',
      colour: 1,
      prescriptions: [prescription],
    },
  ],
  sessions: [
    session('finished', 1, 0, 'tuck', 8),
    session('finished', 5, 28, 'advanced', 5),
    session('stopped', 3, 49, 'advanced', 6),
    // Only in the Deload week, so there is nothing to compare.
    { ...session('deload', 6, 63, 'tuck', 4), deload: true },
  ],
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
  cycles: [
    {
      ...stamps,
      id: 'finished',
      planId: 'plan',
      choice: { id: 'finished', week: 1, at: made },
      ended: 'finished',
    },
    {
      ...stamps,
      createdAt: made + 40 * day,
      updatedAt: made + 50 * day,
      id: 'stopped',
      planId: 'plan',
      choice: { id: 'stopped', week: 3, at: made + 40 * day },
      ended: 'stopped',
    },
    {
      ...stamps,
      createdAt: made + 60 * day,
      id: 'deload',
      planId: 'plan',
      choice: { id: 'deload', week: 6, at: made + 60 * day },
      ended: 'finished',
    },
  ],
}

test('the earlier Cycles of a Plan, and what changed in each', async ({ page, expectScreen }) => {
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
  await expect(page.getByRole('heading', { name: 'Earlier cycles' })).toBeVisible()
  const rows = page.locator('details summary').filter({ hasText: /Finished|Stopped/ })
  await expect(rows).toHaveText([/Finished$/, /Stopped in week 4$/, /Finished$/])

  await rows.nth(0).click()
  await expect(page.getByText('Nothing logged before the Deload week.')).toBeVisible()
  await rows.nth(2).click()
  await expect(page.getByText(/Tuck 8 s →.*Advanced tuck 5 s/)).toBeVisible()
  await rows.nth(1).click()
  await expect(page.getByText('Advanced tuck 6 s', { exact: true })).toBeVisible()
  await expectScreen('Front lever hypertrophy')
})
