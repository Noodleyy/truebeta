import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { isDesktop } from './layout.ts'

// The Progress hint while logging, from a prepared Export file with a hint ready: accepted and taken
// back, and a scan of each state on a phone and on desktop.

const uuid = (kind: number, n = 0) =>
  `3e6d6a3b-4f4b-4d8b-8a88-6d3c9c${kind}d4d${String(n).padStart(2, '0')}`
const daysAgo = (days: number) => Date.now() - days * 86_400_000
const record = (id: string, time: number) => ({
  id,
  createdAt: time,
  updatedAt: time,
  deletedAt: null,
})

const [pushUp, row, dip] = [uuid(100), uuid(101), uuid(102)]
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
const prescriptions = [prescription(1, pushUp, 1), prescription(2, row, 2), prescription(3, dip, 2)]
const routineId = uuid(400)

/** Near the top of Row and Dip. */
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
    sets: [12, 11].map((value) => ({ measureType: 'reps', value })),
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

async function openBackup(page: Page) {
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

test('a hint is accepted and taken back, also while resting', async ({ page, expectScreen }) => {
  // Many axe scans, each in light and dark.
  test.slow()
  // A short phone has the least room.
  if (!isDesktop(page)) await page.setViewportSize({ width: 412, height: 640 })
  const log = page.getByRole('button', { name: 'Log set' })
  // A desktop window scrolls: only on a phone has the button to stay in view.
  const expectInView = async () => {
    if (!isDesktop(page)) await expect(log).toBeInViewport({ ratio: 1 })
  }
  await openBackup(page)
  await page.goto('/')
  await page.getByRole('button', { name: 'Start Pull day' }).click()
  const reps = page.getByRole('textbox', { name: 'Reps' })
  await expectScreen('Push-up')
  await log.click()

  // The Row, with the rest of the Push-up still running.
  const go = page.getByRole('button', { name: 'Go to Advanced tuck' })
  const why = page.getByText('Last 2 times: 12 · 11 and 12 · 11 reps')
  await expect(go).toBeVisible()
  await expect(why).toBeHidden()
  await expectInView()
  await expectScreen('Front lever row')

  await go.click()
  const back = page.getByRole('button', { name: 'Back to Tuck' })
  await expect(back).toBeVisible()
  await expect(log).toBeFocused()
  await expect(reps).toHaveValue('8')
  await expectInView()
  await expectScreen('Front lever row')
  await back.click()
  await expect(reps).toHaveValue('12')

  await page.getByRole('button', { name: 'Skip rest' }).click()
  await expect(why).toBeVisible()
  await expectInView()
  await expectScreen('Front lever row')

  await go.click()
  const done = page.getByText('Up to Advanced tuck, from 8 reps')
  await expect(done).toBeAttached()
  await expect(log).toBeFocused()
  await expectInView()
  await expectScreen('Front lever row')

  await log.click()
  await expect(back).toBeHidden()
  await log.click()

  // Nothing to tap: it only says so.
  await expect(page.getByText('Time to make it harder')).toBeVisible()
  await expectInView()
  await expectScreen('Assisted dip')
})
