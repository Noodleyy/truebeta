import { expect, goOnWithoutInstalling, test } from './fixtures.ts'
import { besideListLevel, isDesktop } from './layout.ts'

const made = Date.UTC(2026, 11, 1, 12)
const stamps = { createdAt: made, updatedAt: made, deletedAt: null }
const day = 86_400_000

const prescription = {
  id: 'hold',
  exerciseId: 'hold',
  sets: { min: 1, max: 1 },
  amount: { min: 3, max: 10 },
}

const cycle = (id: string, days: number, answered: boolean) => ({
  ...stamps,
  createdAt: made + days * day,
  id,
  planId: 'plan',
  choice: { id, week: 1, at: made + days * day },
  ended: 'finished',
  ...(answered && { adviceAnswered: true }),
})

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

/** A Plan after two finished Cycles, the advice after the second one still to be answered. */
const backupOf = (builtIn: string, name: string) => ({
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
      prescriptions: [{ ...prescription, category: 'unsupported-static' }],
    },
  ],
  sessions: [
    session('first', 1, 0, 'tuck', 6),
    session('second', 1, 40, 'tuck', 8),
    session('second', 4, 60, 'advanced', 5),
  ],
  plans: [
    {
      ...stamps,
      id: 'plan',
      builtIn,
      name,
      weeks: 5,
      routines: [{ routineId: 'skill', kind: 'skill' }],
      restRules: [],
    },
  ],
  cycles: [cycle('first', 0, true), cycle('second', 40, false)],
})

async function merge(page: import('@playwright/test').Page, builtIn: string, name: string) {
  await page.goto('/')
  await goOnWithoutInstalling(page)
  await page.getByLabel('Backup file').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(backupOf(builtIn, name))),
  })
  await page.getByRole('dialog').getByRole('button', { name: 'Merge' }).click()
  await expect(page.getByText('Backup merged')).toBeVisible()
  await page.goto('/')
}

test('after two skill Cycles: what changed, and back to hypertrophy', async ({
  page,
  expectScreen,
}) => {
  await merge(page, 'front-lever-skill', 'Front lever skill')
  const advice = page.getByRole('region', { name: 'Front lever skill is finished' })
  await expect(advice.getByText('Are you getting better?')).toBeVisible()
  await expect(advice.getByText(/Tuck 8 s →.*Advanced tuck 5 s/)).toBeVisible()
  await expectScreen('Home')

  await advice.getByRole('button', { name: 'No, back to hypertrophy' }).click()
  await expect(
    page.getByText('Filled in with what you do now. You can still change it.'),
  ).toBeVisible()
  await expectScreen('Front lever hypertrophy')
  await page.getByRole('button', { name: 'Add plan' }).click()

  await expect(page.getByText('“Front lever hypertrophy” is added to your routines.')).toBeVisible()
  await expect(advice).toBeHidden()
})

test('the advice on the summary of the last Session, until Not now', async ({
  page,
  expectScreen,
}) => {
  await merge(page, 'front-lever-hypertrophy', 'Front lever hypertrophy')
  const advice = page.getByRole('region', { name: 'Front lever hypertrophy is finished' })
  await expect(advice.getByText(/^That makes 2 in a row\./)).toBeVisible()
  await advice.getByText('What changed').click()
  await expectScreen('Home')

  await page.goto('/sessions/second-4/summary')
  await expect(advice).toBeVisible()
  if (!isDesktop(page))
    await expect(page.getByRole('link', { name: 'Done' })).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('button', { name: /^Go on with/ })).toBeHidden()
  await expectScreen('Skill 1', besideListLevel(page))
  await advice.getByRole('button', { name: 'Not now' }).click()
  await expect(advice).toBeHidden()
  await page.getByRole('link', { name: 'Home' }).first().click()
  await expect(page.getByRole('button', { name: 'Start cycle' })).toBeVisible()
  await expect(advice).toBeHidden()
})
