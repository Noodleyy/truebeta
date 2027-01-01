import type { Page } from '@playwright/test'
import { expect, test } from './fixtures.ts'
import { besideListLevel, mainNav, sessionRow } from './layout.ts'

// The Plans on Home, from a prepared Export file. The mobile projects have the phone layout, Firefox
// desktop the desktop one (docs/testing.md).

/** Noon on that day of January 2027: the 4th is a Monday. */
const at = (day: number) => new Date(2027, 0, day, 12).getTime()

const record = (id: string) => ({ id, createdAt: at(1), updatedAt: at(1), deletedAt: null })

const routineNames = ['Skill 1', 'Hypertrophy 1', 'Skill 2', 'Hypertrophy 2']

/** A Plan of 6 weeks with its own Routines, and its Cycle in `week`, or none. */
function plan(key: string, name: string, week: number | undefined) {
  const routines = routineNames.map((routine, index) => ({
    ...record(`${key}-${index}`),
    name: routine,
    icon: index % 2 === 0 ? 'power' : 'strength',
    colour: index % 2 === 0 ? 1 : 3,
    prescriptions: [
      {
        id: `${key}-${index}-p`,
        exerciseId: 'row',
        sets: { min: 2, max: 2 },
        amount: { min: 8, max: 12 },
        laterSets: [{ min: 3, max: 3 }],
      },
    ],
  }))
  return {
    routines,
    plan: {
      ...record(key),
      builtIn: key,
      name,
      weeks: 6,
      routines: routines.map(({ id }, index) => ({
        routineId: id,
        kind: index % 2 === 0 ? 'skill' : 'hypertrophy',
      })),
      restRules: [{ after: 'hypertrophy', before: 'hypertrophy', fullDays: 1 }],
    },
    cycles:
      week === undefined
        ? []
        : [
            {
              ...record(`${key}-cycle`),
              planId: key,
              choice: { id: `${key}-choice`, week, at: at(1) },
            },
          ],
  }
}

/** A Session with one logged Set, in the week that was chosen. */
const session = (key: string, routine: number, week: number) => ({
  ...record(`${key}-done-${routine}`),
  startedAt: at(4),
  note: '',
  routineId: `${key}-${routine}`,
  planId: key,
  cycleId: `${key}-cycle`,
  week,
  deload: week === 6,
  weekChoiceId: `${key}-choice`,
  prescriptions: [],
  exercises: [
    {
      id: `${key}-done-${routine}-e`,
      exerciseId: 'row',
      sets: [{ measureType: 'reps', value: 8 }],
    },
  ],
})

/** Opens Home on Tuesday 5 January with these Plans, merged from a backup. */
async function homeWith(
  page: Page,
  plans: ReturnType<typeof plan>[],
  sessions: ReturnType<typeof session>[] = [],
) {
  await page.clock.setFixedTime(at(5))
  await page.goto('/settings')
  const choosing = page.waitForEvent('filechooser')
  await page.getByRole('button', { name: 'Open backup' }).click()
  const file = {
    format: 'truebeta-export',
    formatVersion: 4,
    exportedAt: at(4),
    appVersion: '0.7.0',
    exercises: [{ ...record('row'), name: 'Bodyweight row', measureType: 'reps' }],
    routines: plans.flatMap((each) => each.routines),
    sessions,
    plans: plans.map((each) => each.plan),
    cycles: plans.flatMap((each) => each.cycles),
  }
  await (
    await choosing
  ).setFiles({
    name: 'plans.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  })
  await page.getByRole('button', { name: 'Merge' }).click()
  await expect(page.getByText('Backup merged')).toBeVisible()
  await page.getByRole('link', { name: 'Home' }).click()
}

test('each Plan shows its week, what is up next and what was done', async ({
  page,
  expectScreen,
}) => {
  await homeWith(
    page,
    [plan('hyper', 'Front lever hypertrophy', 2), plan('skill', 'Front lever skill', 6)],
    [session('hyper', 0, 2), session('skill', 1, 6)],
  )

  const hypertrophy = page.getByRole('region', { name: /Front lever hypertrophy/ })
  await expect(hypertrophy.getByText('Week 2 of 6')).toBeVisible()
  await expect(hypertrophy.getByText('Up next', { exact: true })).toBeVisible()
  await expect(hypertrophy.getByText('3 × 8–12')).toBeVisible()
  await expect(hypertrophy.getByRole('link', { name: /Skill 1 ?, done this week/ })).toBeVisible()
  const skill = page.getByRole('region', { name: /Front lever skill/ })
  await expect(skill.getByText('Week 6 of 6 · Deload')).toBeVisible()
  await expect(skill.getByText(/^Deload week/)).toBeVisible()
  await expectScreen('Home')

  await hypertrophy.getByRole('button', { name: 'Start Hypertrophy 1' }).click()
  await expect(page.getByRole('button', { name: 'Log set' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Set 3/ })).toBeVisible()
})

test('a Plan without a running Cycle starts one, and rest comes first after training', async ({
  page,
  expectScreen,
}) => {
  await homeWith(page, [plan('hyper', 'Front lever hypertrophy', undefined)])
  await expect(page.getByRole('button', { name: 'Start Skill 1' })).toBeVisible()
  await expectScreen('Home')

  await page.getByRole('button', { name: 'Start cycle' }).click()

  await expect(page.getByText('Week 1 of 6')).toBeVisible()
  await expectScreen('Home')
})

test('what is left needs rest', async ({ page, expectScreen }) => {
  await homeWith(
    page,
    [plan('hyper', 'Front lever hypertrophy', 1)],
    [session('hyper', 0, 1), session('hyper', 1, 1), session('hyper', 2, 1)],
  )

  await expect(page.getByText('Up next, rest first')).toBeVisible()
  await expectScreen('Home')
})

test('a Session is named with its Plan and week', async ({ page, expectScreen }) => {
  await homeWith(
    page,
    [plan('hyper', 'Front lever hypertrophy', 2)],
    [{ ...session('hyper', 0, 2), startedAt: at(5) }],
  )
  // On Home in Continue, or in the sidebar.
  const today = page.getByRole('link', { name: 'Continue' })
  await expect(today.locator('..').getByText('Front lever hypertrophy')).toBeVisible()
  await expectScreen('Home')

  await mainNav(page).getByRole('link', { name: 'History' }).click()
  const row = sessionRow(page, 'Front lever hypertrophy · Week 2')
  await expectScreen('History')

  await row.click()
  await expect(page.getByRole('paragraph').filter({ hasText: '· Week 2' })).toBeVisible()
  await expectScreen('Skill 1', besideListLevel(page))
})
