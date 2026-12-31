// A Plan made for the test, and training its Routines. The rules know no plan by name.
import { vi } from 'vitest'
import { runningCycle } from '../data/cycleRules.ts'
import { readCycleRecords, startFromRoutine } from '../data/cycles.ts'
import { db } from '../data/db.ts'
import type { Exercise } from '../data/exercises.ts'
import type { Plan } from '../data/plans.ts'
import { newRecord } from '../data/records.ts'
import type { Routine } from '../data/routines.ts'
import { logSet, setSessionNote, type Session } from '../data/sessions.ts'

/** Noon on that day of January 2027: the 4th is a Monday. */
export const at = (day: number) => new Date(2027, 0, day, 12).getTime()

export function setClock(time: number) {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(time)
}

export type TestPlan = Plan & { routineIds: string[] }

async function addPlan(
  kinds: ('skill' | 'hypertrophy')[],
  weeks: number,
  restRules: Plan['restRules'],
): Promise<TestPlan> {
  const routines = kinds.map((_, index) =>
    newRecord<Routine>({
      name: `Routine ${index + 1}`,
      icon: 'strength',
      colour: 1,
      prescriptions: [
        {
          id: crypto.randomUUID(),
          exerciseId: 'pull-up',
          sets: { min: 2, max: 2 },
          amount: { min: 8, max: 12 },
          laterSets: [{ min: 3, max: 3 }],
        },
      ],
    }),
  )
  const plan = newRecord<Plan>({
    builtIn: 'for-the-test',
    name: 'Test plan',
    weeks,
    routines: routines.map(({ id }, index) => ({ routineId: id, kind: kinds[index]! })),
    restRules,
  })
  await db.exercises.put({
    ...newRecord<Exercise>({ name: 'Pull-up', measureType: 'reps' }),
    id: 'pull-up',
  })
  await db.routines.bulkAdd(routines)
  await db.plans.add(plan)
  return { ...plan, routineIds: routines.map(({ id }) => id) }
}

/** Skill, hypertrophy, skill, hypertrophy over 6 weeks, with 1 day of rest between hypertrophy. */
export const hypertrophy = () =>
  addPlan(['skill', 'hypertrophy', 'skill', 'hypertrophy'], 6, [
    { after: 'hypertrophy', before: 'hypertrophy', fullDays: 1 },
    { after: 'hypertrophy', before: 'skill', fullDays: 0 },
  ])

/** Three skill Routines and one for hypertrophy over 5 weeks, with 1 day of rest between skill. */
export const skill = () =>
  addPlan(['skill', 'skill', 'skill', 'hypertrophy'], 5, [
    { after: 'skill', before: 'skill', fullDays: 1 },
    { after: 'hypertrophy', before: 'skill', fullDays: 0 },
  ])

/** Where the running Cycle of the Plan stands. */
export async function currentWeek(planId: string) {
  return runningCycle((await db.plans.get(planId))!, await readCycleRecords())
}

export async function start(routineId: string) {
  return startFromRoutine((await db.routines.get(routineId))!)
}

export async function log(session: Session) {
  await logSet(session.id, session.exercises[0]!.id, 0, { measureType: 'reps', value: 8 })
}

/** A Session of the Routine with one logged Set. */
export async function train(routineId: string) {
  const session = await start(routineId)
  await log(session)
  return session
}

export async function note(routineId: string) {
  const session = await start(routineId)
  await setSessionNote(session.id, 'Too tired')
}

export async function trainWeek(plan: TestPlan) {
  const sessions = []
  for (const routineId of plan.routineIds) sessions.push(await train(routineId))
  return sessions
}
