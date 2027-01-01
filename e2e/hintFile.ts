// A prepared Export file with a Progress hint ready for each Exercise of "Pull day".
import type { Page } from '@playwright/test'
import { expect } from './fixtures.ts'

const uuid = (kind: number, n = 0) =>
  `3e6d6a3b-4f4b-4d8b-8a88-6d3c9c${kind}d4d${String(n).padStart(2, '0')}`
const daysAgo = (days: number) => Date.now() - days * 86_400_000
const record = (id: string, time: number) => ({
  id,
  createdAt: time,
  updatedAt: time,
  deletedAt: null,
})

const [pushUp, row, dip, pullUp, squat] = [100, 101, 102, 103, 104].map((kind) => uuid(kind)) as [
  string,
  string,
  string,
  string,
  string,
]
const ladder = [
  { id: uuid(200), name: 'Tuck' },
  { id: uuid(201), name: 'Advanced tuck' },
]
const amount = { min: 8, max: 12 }
const prescription = (n: number, exerciseId: string, sets: number) => ({
  id: uuid(300, n),
  exerciseId,
  sets: { min: sets, max: sets },
  amount,
  rest: { min: 90, max: 120 },
})
// Push-up has one Set, so that the rest after it runs on the Row.
const prescriptions = [
  prescription(1, pushUp, 1),
  prescription(2, row, 2),
  prescription(3, dip, 2),
  prescription(4, pullUp, 1),
  prescription(5, squat, 1),
]
const routineId = uuid(400)

/** Near the top of Row, Dip and Pull-up, and below the range of Squat. */
const session = (days: number) => ({
  ...record(uuid(500, days), daysAgo(days)),
  startedAt: daysAgo(days),
  note: '',
  routineId,
  prescriptions: prescriptions.slice(1),
  exercises: prescriptions.slice(1).map(({ id, exerciseId }, index) => ({
    id: uuid(600 + index, days),
    exerciseId,
    prescriptionId: id,
    ...(exerciseId === row && { step: ladder[0]!.id }),
    ...((exerciseId === pullUp || exerciseId === squat) && { addedWeight: 10 }),
    sets: (exerciseId === squat ? [7] : [12, 11]).map((value) => ({ measureType: 'reps', value })),
  })),
})

const backup = () => ({
  format: 'truebeta-export',
  formatVersion: 4,
  exportedAt: daysAgo(1),
  appVersion: '0.7.0',
  exercises: [
    { ...record(pushUp, daysAgo(30)), name: 'Push-up', measureType: 'reps' },
    {
      ...record(row, daysAgo(30)),
      name: 'Front lever row',
      measureType: 'reps',
      noAddedWeight: true,
      ladder,
    },
    { ...record(dip, daysAgo(30)), name: 'Assisted dip', measureType: 'reps', noAddedWeight: true },
    { ...record(pullUp, daysAgo(30)), name: 'Pull-up', measureType: 'reps' },
    { ...record(squat, daysAgo(30)), name: 'Squat', measureType: 'reps' },
  ],
  routines: [
    {
      ...record(routineId, daysAgo(30)),
      name: 'Pull day',
      icon: 'power',
      colour: 2,
      prescriptions,
    },
  ],
  sessions: [session(6), session(3)],
  plans: [],
  cycles: [],
})

export async function openBackup(page: Page) {
  await page.goto('/settings')
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  await (
    await choosing
  ).setFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backup())),
  })
  await page.getByRole('button', { name: 'Merge' }).click()
  await expect(page.getByText('Backup merged')).toBeVisible()
}
