// What the tests of finding and adding a Built-in plan read and change in storage, which they cannot
// do themselves (ADR 0007).
import type { CategoryChoice } from '../data/addPlan.ts'
import type { BuiltInPlan } from '../data/builtInPlans.ts'
import { db } from '../data/db.ts'
import type { Exercise } from '../data/exercises.ts'
import type { Cycle, Plan } from '../data/plans.ts'

export const storeExercises = (exercises: Exercise[]) => db.exercises.bulkAdd(exercises)

export const storedPlanData = async () => ({
  exercises: await db.exercises.toArray(),
  routines: (await db.routines.toArray()).sort((a, b) => a.createdAt - b.createdAt),
  plans: await db.plans.toArray(),
  cycles: await db.cycles.toArray(),
})

/** Changes every Plan and Cycle, such as to a state that no screen leads to yet. */
export async function changePlans(plan: Partial<Plan>, cycle: Partial<Cycle> = {}) {
  await db.plans.toCollection().modify(plan)
  await db.cycles.toCollection().modify(cycle)
}

export const clearStored = () =>
  Promise.all(
    [db.exercises, db.routines, db.sessions, db.plans, db.cycles].map((table) => table.clear()),
  )

/** The first Exercise of each category, on the step that the plan starts on. */
export const firstChoices = (builtIn: BuiltInPlan): Record<string, CategoryChoice> =>
  Object.fromEntries(
    builtIn.categories.map(({ id, exercises: [first] }) => [
      id,
      {
        exercise: { name: first!.name },
        ...(first!.startStep && { step: first!.startStep }),
      },
    ]),
  )
