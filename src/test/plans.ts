// What the tests of the screens of a Plan read and change in storage, which they cannot do
// themselves (ADR 0007).
import { db } from '../data/db.ts'
import { setsOfWeek, type Plan } from '../data/plans.ts'

export async function changePlan(id: string, changes: Partial<Plan>) {
  await db.plans.update(id, changes)
}

/** The Sets of the first Prescription of the Routine in each of the weeks. */
export async function storedSets(routineId: string, weeks: number) {
  const [prescription] = (await db.routines.get(routineId))!.prescriptions
  return Array.from(
    { length: weeks },
    (_, index) => setsOfWeek(prescription!, index + 1, index + 1 === weeks).min,
  )
}

/** How each stored Cycle ended. */
export async function storedEnds() {
  return (await db.cycles.toArray()).map((cycle) => cycle.ended)
}
