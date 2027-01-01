import type { Page } from '@playwright/test'
import { expect } from './fixtures.ts'

// A prepared Export file with Plans, for the specs of the Plans on Home.

/** Noon on that day of January 2027: the 4th is a Monday. */
export const at = (day: number) => new Date(2027, 0, day, 12).getTime()

const record = (id: string) => ({ id, createdAt: at(1), updatedAt: at(1), deletedAt: null })

const routineNames = ['Skill 1', 'Hypertrophy 1', 'Skill 2', 'Hypertrophy 2']

/** A Plan of 6 weeks with its own Routines, and its Cycle in `week`, or none. */
export function plan(key: string, name: string, week: number | undefined) {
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
export const session = (key: string, routine: number, week: number) => ({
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

/** Opens Home with these Plans, merged from a backup, on Tuesday 5 January or the `day` given. */
export async function homeWith(
  page: Page,
  plans: ReturnType<typeof plan>[],
  sessions: ReturnType<typeof session>[] = [],
  day = 5,
) {
  await page.clock.setFixedTime(at(day))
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
